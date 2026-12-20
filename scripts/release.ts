import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

type Commit = {
  hash: string;
  short: string;
  subject: string;
  body: string;
  author: string;
  type: string;
  scope: string;
  description: string;
  breaking: boolean;
};

const dryRun = process.argv.includes("--dry-run");

function git(...args: string[]) {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

function run(command: string, args: string[]) {
  execFileSync(command, args, { stdio: "inherit" });
}

function getRepository() {
  if (process.env.GITHUB_REPOSITORY) return process.env.GITHUB_REPOSITORY;
  try {
    const remote = git("remote", "get-url", "origin");
    const match = remote.match(/github\.com[:/](.+?)(?:\.git)?$/);
    if (match) return match[1];
  } catch {
    // ignore missing remote
  }
  return "";
}

function getLastTag() {
  try {
    return git("describe", "--tags", "--abbrev=0", "--match", "v*");
  } catch {
    return "";
  }
}

function getCommits(range: string): Commit[] {
  const raw = execFileSync(
    "git",
    [
      "log",
      "--reverse",
      "--format=%H%x1f%h%x1f%s%x1f%an%x1f%B%x1e",
      range,
    ],
    { encoding: "utf8" },
  );

  return raw
    .split("\x1e")
    .map((record) => record.trim())
    .filter(Boolean)
    .map((record) => {
      const [hash, short, subject, author, body = ""] = record.split("\x1f");
      const bodyText = body.trim();
      const match = subject.match(
        /^([a-zA-Z]+)(?:\(([^)]+)\))?(!)?:\s*(.+)$/,
      );
      const type = match ? match[1].toLowerCase() : "other";
      const scope = match?.[2] || "";
      const bang = Boolean(match?.[3]);
      const description = match ? match[4] : subject;
      const breaking =
        bang || /(^|\n)BREAKING[ -]CHANGE:/.test(bodyText);

      return {
        hash,
        short,
        subject,
        body: bodyText,
        author,
        type,
        scope,
        description,
        breaking,
      };
    });
}

function nextVersion(baseVersion: string, commits: Commit[]) {
  const [major = 0, minor = 0, patch = 0] = baseVersion
    .replace(/^v/, "")
    .split(".")
    .map((part) => Number(part) || 0);

  const hasBreaking = commits.some((commit) => commit.breaking);
  const hasFeature = commits.some((commit) => commit.type === "feat");

  // 0.x 阶段 breaking change 只升 minor，避免一上来跳到 1.0.0
  if (hasBreaking && major > 0) return `${major + 1}.0.0`;
  if (hasBreaking || hasFeature) return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

function buildChangelogEntry(
  version: string,
  commits: Commit[],
  repository: string,
) {
  const date = new Date().toISOString().slice(0, 10);
  const counts = new Map<string, number>();
  for (const commit of commits) {
    counts.set(commit.type, (counts.get(commit.type) || 0) + 1);
  }

  const preferredOrder = [
    "feat",
    "fix",
    "perf",
    "refactor",
    "docs",
    "style",
    "test",
    "build",
    "ci",
    "chore",
    "revert",
    "other",
  ];
  const types = [
    ...preferredOrder.filter((type) => counts.has(type)),
    ...[...counts.keys()]
      .filter((type) => !preferredOrder.includes(type))
      .sort(),
  ];

  const commitLink = (commit: Commit) =>
    repository
      ? `[\`${commit.short}\`](https://github.com/${repository}/commit/${commit.hash})`
      : `\`${commit.short}\``;

  const lines: string[] = [
    `## v${version} (${date})`,
    "",
    "### 提交统计",
    "",
    "| 类型 | 数量 |",
    "| --- | ---: |",
    ...types.map((type) => `| ${type} | ${counts.get(type)} |`),
    `| 合计 | ${commits.length} |`,
    "",
    "### 变更内容",
    "",
  ];

  for (const type of types) {
    const items = commits.filter((commit) => commit.type === type);
    if (!items.length) continue;
    lines.push(`#### ${type}`, "");
    for (const commit of items) {
      const scope = commit.scope ? `**${commit.scope}:** ` : "";
      const breaking = commit.breaking ? " ⚠️ BREAKING" : "";
      lines.push(
        `- ${scope}${commit.description} (${commitLink(commit)})${breaking}`,
      );
    }
    lines.push("");
  }

  return lines.join("\n").trimEnd() + "\n";
}

function updateChangelog(entry: string) {
  const changelog = existsSync("CHANGELOG.md")
    ? readFileSync("CHANGELOG.md", "utf8")
    : "";
  if (!changelog.trim()) {
    return `# Changelog\n\n${entry}`;
  }

  const firstLineEnd = changelog.indexOf("\n");
  const firstLine =
    firstLineEnd === -1 ? changelog : changelog.slice(0, firstLineEnd);
  if (firstLine.trim().toLowerCase() === "# changelog") {
    const rest =
      firstLineEnd === -1
        ? ""
        : changelog.slice(firstLineEnd + 1).replace(/^\n+/, "");
    return `${firstLine}\n\n${entry}${rest ? `\n${rest}` : ""}`;
  }

  return `${entry}\n${changelog}`;
}

const lastTag = getLastTag();
const range = lastTag ? `${lastTag}..HEAD` : "HEAD";
const commits = getCommits(range);

if (commits.length === 0) {
  console.log("没有自上次发布以来的新提交，跳过发布。");
  process.exit(0);
}

const pkgPath = "package.json";
const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
const baseVersion = lastTag || `v${pkg.version}`;
const version = nextVersion(baseVersion, commits);
const repository = getRepository();
const entry = buildChangelogEntry(version, commits, repository);
const tag = `v${version}`;

if (dryRun) {
  console.log(`baseline: ${lastTag || "none"}`);
  console.log(`next: ${tag}`);
  console.log(entry);
  process.exit(0);
}

writeFileSync(
  pkgPath,
  `${JSON.stringify({ ...pkg, version }, null, 2)}\n`,
);
writeFileSync("CHANGELOG.md", updateChangelog(entry));

run("bun", ["run", "build"]);

const notesPath = join(tmpdir(), `x-userscript-release-${tag}.md`);
writeFileSync(notesPath, entry);

git("add", "package.json", "CHANGELOG.md");
git("commit", "-m", `chore(release): ${tag}`);
git("tag", tag);
git("push", "--atomic", "origin", "HEAD:main", `refs/tags/${tag}`);

run("gh", [
  "release",
  "create",
  tag,
  "dist/x-userscript.user.js",
  "--title",
  tag,
  "--notes-file",
  notesPath,
]);

console.log(`Released ${tag}`);
