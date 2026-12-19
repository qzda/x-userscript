// ==UserScript==
// @name X/Twitter Clear
// @description X/Twitter Clear userscript.
// @author qzda
// @version 0.0.4
// @match https://x.com/*
// @namespace https://github.com/qzda/x-userscript/
// @supportURL https://github.com/qzda/x-userscript/issues/new
// @downloadURL https://raw.githubusercontent.com/qzda/x-userscript/main/dist/x-userscript.user.js
// @updateURL https://raw.githubusercontent.com/qzda/x-userscript/main/dist/x-userscript.user.js
// @icon https://raw.githubusercontent.com/qzda/x-userscript/main/image/logo.svg
// @copyright MIT
// @run-at document-start
// @connect raw.githubusercontent.com
// @connect github.com
// @grant GM_registerMenuCommand
// @grant GM_unregisterMenuCommand
// @grant GM_getValue
// @grant GM_setValue
// @grant GM_addStyle
// @grant GM_addElement
// ==/UserScript==

// node_modules/@qzda/prolog/dist/index.js
var Colors = {
  black: 30,
  red: 31,
  green: 32,
  yellow: 33,
  blue: 34,
  magenta: 35,
  cyan: 36,
  white: 37,
  gray: 90,
  brightBlack: 90,
  brightRed: 91,
  brightGreen: 92,
  brightYellow: 93,
  brightBlue: 94,
  brightMagenta: 95,
  brightCyan: 96,
  brightWhite: 97
};
var Backgrounds = {
  bgBlack: 40,
  bgRed: 41,
  bgGreen: 42,
  bgYellow: 43,
  bgBlue: 44,
  bgMagenta: 45,
  bgCyan: 46,
  bgWhite: 47,
  bgGray: 100,
  bgBrightBlack: 100,
  bgBrightRed: 101,
  bgBrightGreen: 102,
  bgBrightYellow: 103,
  bgBrightBlue: 104,
  bgBrightMagenta: 105,
  bgBrightCyan: 106,
  bgBrightWhite: 107
};
var OtherStyles = {
  bold: 1,
  italic: 3,
  underline: 4
};
var Obj = Object.assign(Object.assign(Object.assign({}, Object.keys(Colors).reduce((_obj, color) => {
  _obj[color] = (str) => `\x1B[${Colors[color]}m${str}\x1B[0m`;
  return _obj;
}, {})), Object.keys(Backgrounds).reduce((_obj, bg) => {
  _obj[bg] = (str) => `\x1B[${Backgrounds[bg]}m${str}\x1B[0m`;
  return _obj;
}, {})), Object.keys(OtherStyles).reduce((_obj, style) => {
  _obj[style] = (str) => `\x1B[${OtherStyles[style]}m${str}\x1B[0m`;
  return _obj;
}, {}));
var dist_default = Obj;

// package.json
var name = "x-userscript";
var version = "0.0.4";

// utils/dev.ts
var isDev = false;

// utils/log.ts
function log(...arg) {
  console.log(dist_default.bgBlack(dist_default.brightYellow(`${name} v${version}`)), ...arg);
}
function devLog(...arg) {
  if (isDev) {
    log(...arg);
  }
}

// user-script/index.ts
log();
var sidebar_testid = "sidebarColumn";
var nav_mark = "data-x-userscript-nav";
var legacy_nav_keys = {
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
  "/i/premium_sign_up": "premium-signup-tab"
};
var profile_path = /^\/[A-Za-z0-9_]{1,15}\/?$/;
var reserved_paths = new Set([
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
  "privacy"
]);
var menuIds = [];
var lastSignature = "";
var refreshTimer;
function getPathname(anchor) {
  const href = anchor.getAttribute("href");
  if (!href)
    return "";
  try {
    return new URL(href, location.origin).pathname;
  } catch {
    return "";
  }
}
function isProfileAnchor(anchor, pathname) {
  if (anchor.querySelector('svg[data-icon="icon-person"]'))
    return true;
  const handle = pathname.replace(/^\/|\/$/g, "");
  return profile_path.test(pathname) && !reserved_paths.has(handle.toLowerCase());
}
function getLegacyNavKey(anchor, pathname) {
  if (isProfileAnchor(anchor, pathname))
    return "AppTabBar_Profile_Link";
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return legacy_nav_keys[normalized];
}
function getNavItemLabel(anchor) {
  const label = anchor.getAttribute("aria-label") || anchor.textContent || "";
  return label.replace(/\s+/g, " ").trim();
}
function getNavItemKeys(anchor) {
  const keys = [];
  const add = (key) => {
    if (key && !keys.includes(key))
      keys.push(key);
  };
  const testid = anchor.getAttribute("data-testid");
  add(testid);
  const pathname = getPathname(anchor);
  if (pathname) {
    add(getLegacyNavKey(anchor, pathname));
    add(`nav:${pathname}`);
  }
  if (!testid)
    add(getNavItemLabel(anchor));
  return keys;
}
function isNavItemHidden(anchor) {
  return getNavItemKeys(anchor).some((key) => GM_getValue(key, false));
}
function findMainNav() {
  const navs = Array.from(document.querySelectorAll("nav"));
  return navs.find((nav) => {
    if (nav.querySelector('a[class*="sidebar-item"]'))
      return true;
    if (Array.from(nav.querySelectorAll("a[href]")).some((anchor) => getPathname(anchor) === "/home")) {
      return true;
    }
    return nav.getAttribute("role") === "navigation" && !!nav.querySelector(':scope > a[data-testid^="AppTabBar_"]');
  }) || null;
}
function getNavItems(nav) {
  const items = new Set;
  nav.querySelectorAll('a[class*="sidebar-item"]').forEach((item) => items.add(item));
  nav.querySelectorAll(":scope > a").forEach((item) => items.add(item));
  if (items.size === 0) {
    nav.querySelectorAll("a[href]").forEach((item) => items.add(item));
  }
  return Array.from(items);
}
function findSidebar() {
  return document.querySelector(`[data-testid="${sidebar_testid}"]`) || document.querySelector("main + aside") || document.querySelector("div:has(> main) > aside");
}
function escapeAttr(value) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, "\\\"");
}
function getHrefVariants(href) {
  const variants = new Set([href]);
  try {
    const pathname = new URL(href, location.origin).pathname;
    variants.add(pathname);
    variants.add(`https://x.com${pathname}`);
    variants.add(`https://twitter.com${pathname}`);
  } catch {}
  return Array.from(variants);
}
function buildNavItemSelector(anchor) {
  const testid = anchor.getAttribute("data-testid");
  if (testid) {
    return `nav[${nav_mark}] a[data-testid="${escapeAttr(testid)}"]`;
  }
  const href = anchor.getAttribute("href");
  if (href) {
    const hrefSelectors = getHrefVariants(href).map((variant) => `a[href="${escapeAttr(variant)}"]`).join(", ");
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
  function updateMenu(keys, label) {
    const hidden = keys.some((key) => GM_getValue(key, false));
    const id = GM_registerMenuCommand(`${hidden ? "❌" : "✅"} ${label}`, () => {
      keys.forEach((key) => GM_setValue(key, !hidden));
      initMenu();
      applyVisibility();
    }, { autoClose: false });
    menuIds.push(id);
  }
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
  const cssRules = [];
  const nav = findMainNav();
  if (nav) {
    nav.setAttribute(nav_mark, "");
    getNavItems(nav).forEach((item) => {
      if (!isNavItemHidden(item))
        return;
      const selector = buildNavItemSelector(item);
      if (selector) {
        cssRules.push(`${selector} { display: none !important; }`);
      }
    });
  }
  const sidebarHidden = GM_getValue(sidebar_testid, false);
  if (sidebarHidden) {
    cssRules.push(`[data-testid="${sidebar_testid}"] { display: none !important; }`);
    cssRules.push(`main + aside, div:has(> main) > aside { display: none !important; }`);
    cssRules.push(`div:has(> main):has(> aside) { grid-template-columns: minmax(0, 1fr) !important; }`);
  }
  let styleElement = document.querySelector(`style#${name}`);
  if (!styleElement) {
    styleElement = document.createElement("style");
    styleElement.id = name;
    (document.head || document.documentElement).appendChild(styleElement);
  }
  styleElement.textContent = cssRules.join(`
`);
}
function getSignature() {
  const nav = findMainNav();
  if (!nav)
    return "";
  const navSignature = getNavItems(nav).map((item) => [
    getNavItemLabel(item),
    item.getAttribute("data-testid") || "",
    item.getAttribute("href") || ""
  ].join("|")).join(",");
  return `${findSidebar() ? "1" : "0"}|${navSignature}`;
}
function refresh() {
  const nav = findMainNav();
  if (!nav)
    return;
  nav.setAttribute(nav_mark, "");
  const signature = getSignature();
  if (signature === lastSignature)
    return;
  lastSignature = signature;
  initMenu();
  applyVisibility();
}
function scheduleRefresh() {
  if (refreshTimer !== undefined)
    return;
  refreshTimer = window.setTimeout(() => {
    refreshTimer = undefined;
    refresh();
  }, 100);
}
var observer = new MutationObserver(() => {
  scheduleRefresh();
});
observer.observe(document, { childList: true, subtree: true });
var _pushState = history.pushState;
var _replaceState = history.replaceState;
history.pushState = function(...args) {
  _pushState.apply(this, args);
  scheduleRefresh();
};
history.replaceState = function(...args) {
  _replaceState.apply(this, args);
  scheduleRefresh();
};
window.addEventListener("popstate", () => {
  scheduleRefresh();
});
scheduleRefresh();
