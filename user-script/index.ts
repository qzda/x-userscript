"use strict";
import { devLog, log } from "../utils/log";
import { name } from "../package.json";
log();

const sidebar_testid = "sidebarColumn";
const nav_mark = "data-x-userscript-nav";

// X 的 2026 新版页面去掉了 data-testid，这里把已知路径映射回旧版 key，
// 让新旧版之间切换时已保存的隐藏设置可以继续生效。
const legacy_nav_keys: Record<string, string> = {
  "/home": "AppTabBar_Home_Link",
  "/explore": "AppTabBar_Explore_Link",
  "/search": "AppTabBar_Explore_Link",
  "/notifications": "AppTabBar_Notifications_Link",
  "/i/chat": "AppTabBar_DirectMessage_Link",
  "/messages": "AppTabBar_DirectMessage_Link",
  "/i/bookmarks": "AppTabBar_Bookmarks_Link",
  "/i/communities": "AppTabBar_Communities_Link",
  "/communities": "AppTabBar_Communities_Link",
  "/i/calls": "AppTabBar_Calls_Link",
  "/i/history": "AppTabBar_History_Link",
  "/i/premium_sign_up": "premium-signup-tab",
};

const profile_path = /^\/[A-Za-z0-9_]{1,15}\/?$/;
const reserved_paths = new Set([
  "home",
  "explore",
  "notifications",
  "messages",
  "search",
  "settings",
  "i",
  "compose",
  "jobs",
  "tos",
  "privacy",
]);

let menuIds: number[] = [];
let lastSignature = "";
let refreshTimer: number | undefined;

function getPathname(anchor: HTMLAnchorElement) {
  const href = anchor.getAttribute("href");
  if (!href) return "";
  try {
    return new URL(href, location.origin).pathname;
  } catch {
    return "";
  }
}

function isProfileAnchor(anchor: HTMLAnchorElement, pathname: string) {
  if (anchor.querySelector('svg[data-icon="icon-person"]')) return true;
  const handle = pathname.replace(/^\/|\/$/g, "");
  return profile_path.test(pathname) && !reserved_paths.has(handle.toLowerCase());
}

function getLegacyNavKey(anchor: HTMLAnchorElement, pathname: string) {
  if (isProfileAnchor(anchor, pathname)) return "AppTabBar_Profile_Link";
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return legacy_nav_keys[normalized];
}

function getNavItemLabel(anchor: HTMLAnchorElement) {
  const label = anchor.getAttribute("aria-label") || anchor.textContent || "";
  return label.replace(/\s+/g, " ").trim();
}

function getNavItemKeys(anchor: HTMLAnchorElement) {
  const keys: string[] = [];
  const add = (key?: string | null) => {
    if (key && !keys.includes(key)) keys.push(key);
  };

  const testid = anchor.getAttribute("data-testid");
  add(testid);
  const pathname = getPathname(anchor);
  if (pathname) {
    add(getLegacyNavKey(anchor, pathname));
    add(`nav:${pathname}`);
  }
  // 旧版对没有 data-testid 的项目用 aria-label 作为 key，保留这个兼容读取。
  if (!testid) add(getNavItemLabel(anchor));

  return keys;
}

function isNavItemHidden(anchor: HTMLAnchorElement) {
  return getNavItemKeys(anchor).some((key) => GM_getValue(key, false));
}

function findMainNav() {
  const navs = Array.from(document.querySelectorAll<HTMLElement>("nav"));
  return (
    navs.find((nav) => {
      // 新版：左侧导航里的链接带 sidebar-item class
      if (nav.querySelector('a[class*="sidebar-item"]')) return true;
      // 新旧版主导航都包含首页入口，避免误匹配页面内的 role="navigation"
      if (
        Array.from(nav.querySelectorAll<HTMLAnchorElement>("a[href]")).some(
          (anchor) => getPathname(anchor) === "/home",
        )
      ) {
        return true;
      }
      // 旧版兜底
      return (
        nav.getAttribute("role") === "navigation" &&
        !!nav.querySelector(':scope > a[data-testid^="AppTabBar_"]')
      );
    }) || null
  );
}

function getNavItems(nav: HTMLElement) {
  const items = new Set<HTMLAnchorElement>();
  nav
    .querySelectorAll<HTMLAnchorElement>('a[class*="sidebar-item"]')
    .forEach((item) => items.add(item));
  nav
    .querySelectorAll<HTMLAnchorElement>(":scope > a")
    .forEach((item) => items.add(item));

  if (items.size === 0) {
    nav
      .querySelectorAll<HTMLAnchorElement>("a[href]")
      .forEach((item) => items.add(item));
  }

  return Array.from(items);
}

function findSidebar() {
  return (
    document.querySelector<HTMLElement>(`[data-testid="${sidebar_testid}"]`) ||
    // 新版：main 的同级 aside 是右侧栏
    document.querySelector<HTMLElement>("main + aside") ||
    document.querySelector<HTMLElement>("div:has(> main) > aside")
  );
}

function escapeAttr(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function getHrefVariants(href: string) {
  const variants = new Set<string>([href]);
  try {
    const pathname = new URL(href, location.origin).pathname;
    variants.add(pathname);
    variants.add(`https://x.com${pathname}`);
    variants.add(`https://twitter.com${pathname}`);
  } catch {
    // ignore invalid href
  }
  return Array.from(variants);
}

function buildNavItemSelector(anchor: HTMLAnchorElement) {
  const testid = anchor.getAttribute("data-testid");
  if (testid) {
    return `nav[${nav_mark}] a[data-testid="${escapeAttr(testid)}"]`;
  }

  const href = anchor.getAttribute("href");
  if (href) {
    const hrefSelectors = getHrefVariants(href)
      .map((variant) => `a[href="${escapeAttr(variant)}"]`)
      .join(", ");
    return `nav[${nav_mark}] :is(${hrefSelectors})`;
  }

  const label = getNavItemLabel(anchor);
  if (label) {
    return `nav[${nav_mark}] a[aria-label="${escapeAttr(label)}"]`;
  }

  return null;
}

function initMenu() {
  devLog("initMenu");

  function updateMenu(keys: string[], label: string) {
    const hidden = keys.some((key) => GM_getValue(key, false));

    const id = GM_registerMenuCommand(
      `${hidden ? "❌" : "✅"} ${label}`,
      () => {
        keys.forEach((key) => GM_setValue(key, !hidden));
        initMenu(); // 重新刷新菜单
        applyVisibility();
      },
      { autoClose: false },
    );
    menuIds.push(id);
  }

  // 先清空旧菜单
  menuIds.forEach((id) => {
    GM_unregisterMenuCommand(id);
  });
  menuIds = [];

  const nav = findMainNav();
  if (nav) {
    getNavItems(nav).forEach((item) => {
      const label = getNavItemLabel(item) || getPathname(item);
      if (label) {
        updateMenu(getNavItemKeys(item), label);
      }
    });
  }

  if (findSidebar()) {
    updateMenu([sidebar_testid], "Sidebar");
  }
}

function applyVisibility() {
  devLog("applyVisibility");

  const cssRules: string[] = [];

  // 处理导航栏元素
  const nav = findMainNav();
  if (nav) {
    nav.setAttribute(nav_mark, "");
    getNavItems(nav).forEach((item) => {
      if (!isNavItemHidden(item)) return;
      const selector = buildNavItemSelector(item);
      if (selector) {
        cssRules.push(`${selector} { display: none !important; }`);
      }
    });
  }

  // 处理侧边栏（兼容旧版 data-testid 与新版 main 同级 aside）
  const sidebarHidden = GM_getValue(sidebar_testid, false);
  if (sidebarHidden) {
    cssRules.push(
      `[data-testid="${sidebar_testid}"] { display: none !important; }`,
    );
    cssRules.push(
      `main + aside, div:has(> main) > aside { display: none !important; }`,
    );
    cssRules.push(
      `div:has(> main):has(> aside) { grid-template-columns: minmax(0, 1fr) !important; }`,
    );
  }

  // 获取或创建 style 标签
  let styleElement = document.querySelector(
    `style#${name}`,
  ) as HTMLStyleElement | null;

  if (!styleElement) {
    styleElement = document.createElement("style");
    styleElement.id = name;
    (document.head || document.documentElement).appendChild(styleElement);
  }

  // 更新 CSS 内容
  styleElement.textContent = cssRules.join("\n");
}

function getSignature() {
  const nav = findMainNav();
  if (!nav) return "";

  const navSignature = getNavItems(nav)
    .map((item) =>
      [
        getNavItemLabel(item),
        item.getAttribute("data-testid") || "",
        item.getAttribute("href") || "",
      ].join("|"),
    )
    .join(",");

  return `${findSidebar() ? "1" : "0"}|${navSignature}`;
}

function refresh() {
  const nav = findMainNav();
  if (!nav) return;

  nav.setAttribute(nav_mark, "");
  const signature = getSignature();
  if (signature === lastSignature) return;
  lastSignature = signature;

  initMenu();
  applyVisibility();
}

function scheduleRefresh() {
  if (refreshTimer !== undefined) return;
  refreshTimer = window.setTimeout(() => {
    refreshTimer = undefined;
    refresh();
  }, 100);
}

const observer = new MutationObserver(() => {
  scheduleRefresh();
});
observer.observe(document, { childList: true, subtree: true });

const _pushState = history.pushState;
const _replaceState = history.replaceState;

history.pushState = function (...args) {
  _pushState.apply(this, args);
  scheduleRefresh();
};

history.replaceState = function (...args) {
  _replaceState.apply(this, args);
  scheduleRefresh();
};

window.addEventListener("popstate", () => {
  scheduleRefresh();
});

scheduleRefresh();
