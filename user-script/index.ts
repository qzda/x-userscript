"use strict";
import { devLog, log } from "../utils/log";

log();

const sidebar_testid = "sidebarColumn";

let menuIds: number[] = [];

function initMenu() {
  devLog("initMenu");

  function updateMenu(name: string, label: string) {
    const hidden = GM_getValue(name, false);

    const id = GM_registerMenuCommand(
      `${hidden ? "❌" : "✅"} ${label}`,
      () => {
        GM_setValue(name, !hidden);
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

  const navs = document.querySelectorAll<HTMLLinkElement>(
    'nav[role="navigation"] > a',
  );

  navs.forEach((nav) => {
    const testid = nav.getAttribute("data-testid");
    const label = nav.getAttribute("aria-label");
    if (label) {
      updateMenu(testid || label, label);
    }
  });

  const sidebar = document.querySelector<HTMLDivElement>(
    `div[data-testid="${sidebar_testid}"]`,
  );
  if (sidebar) {
    updateMenu(sidebar_testid, "Sidebar");
  }
}

function applyVisibility() {
  devLog("applyVisibility");

  const navs = document.querySelectorAll<HTMLLinkElement>(
    'nav[role="navigation"] > a',
  );

  navs.forEach((nav) => {
    const testid = nav.getAttribute("data-testid");
    const label = nav.getAttribute("aria-label");

    if (label) {
      const hidden = GM_getValue(testid || label, false);
      nav.style.display = hidden ? "none" : "inherit";
    }
  });

  const sidebar = document.querySelector<HTMLDivElement>(
    `div[data-testid="${sidebar_testid}"]`,
  );
  if (sidebar) {
    const hidden = GM_getValue(sidebar_testid, false);
    sidebar.style.display = hidden ? "none" : "";
  }
}

function main() {
  const mainInterval = setInterval(() => {
    if (document.querySelector("nav")) {
      clearInterval(mainInterval);

      initMenu();
      applyVisibility();
    }
  }, 200);
}

const _pushState = history.pushState;
const _replaceState = history.replaceState;

history.pushState = function (...args) {
  _pushState.apply(this, args);
  main();
};

history.replaceState = function (...args) {
  _replaceState.apply(this, args);
  main();
};

window.addEventListener("popstate", () => {
  main();
});

main();
