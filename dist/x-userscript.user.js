// ==UserScript==
// @name X/Twitter Clear
// @description X/Twitter Clear
// @author qzda
// @version 0.0.3
// @match https://x.com/*
// @namespace https://github.com/qzda/x-userscript/
// @supportURL https://github.com/qzda/x-userscript/issues/new
// @downloadURL https://raw.githubusercontent.com/qzda/x-userscript/main/dist/x-userscript.user.js
// @updateURL https://raw.githubusercontent.com/qzda/x-userscript/main/dist/x-userscript.user.js
// @icon https://raw.githubusercontent.com/qzda/x-userscript/main/image/logo.svg
// @copyright MIT
// @run-at document-end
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
var version = "0.0.3";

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

// user-script/nav.ts
function applyVisibility() {
  devLog("applyVisibility");
  const navs = document.querySelectorAll('nav[role="navigation"] > a');
  devLog("navs", navs);
  navs.forEach((nav) => {
    const href = nav.getAttribute("href");
    const label = nav.getAttribute("aria-label");
    if (href && label) {
      const hidden = GM_getValue(label, false);
      nav.style.display = hidden ? "none" : "inherit";
    }
  });
}

// user-script/menu.ts
var menuIds = [];
function initMenu() {
  devLog("initMenu");
  while (menuIds.length) {
    const id = menuIds.pop();
    if (id) {
      GM_unregisterMenuCommand(id);
    }
  }
  const navs = document.querySelectorAll('nav[role="navigation"] > a');
  devLog("navs", navs);
  navs.forEach((nav) => {
    const href = nav.getAttribute("href");
    const label = nav.getAttribute("aria-label");
    if (href && label) {
      const hidden = GM_getValue(label, false);
      const id = GM_registerMenuCommand(`${hidden ? "✅" : "❌"} ${label}`, () => {
        GM_setValue(label, !hidden);
        initMenu();
        applyVisibility();
      }, { autoClose: false });
      menuIds.push(id);
    }
  });
}

// user-script/index.ts
log();
var navInterval = setInterval(() => {
  if (document.querySelector("nav")) {
    initMenu();
    clearInterval(navInterval);
    applyVisibility();
  }
}, 200);
window.addEventListener("click", () => {
  const navInterval2 = setInterval(() => {
    if (document.querySelector("nav")) {
      initMenu();
      clearInterval(navInterval2);
      applyVisibility();
    }
  }, 200);
});
