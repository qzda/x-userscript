import { devLog } from "../utils/log";
import { applyVisibility } from "./nav";

export const menuIds: number[] = [];

export function initMenu() {
  devLog("initMenu");

  // 先清空旧菜单
  while (menuIds.length) {
    const id = menuIds.pop();
    if (id) {
      GM_unregisterMenuCommand(id);
    }
  }

  const navs = document.querySelectorAll<HTMLLinkElement>(
    'nav[role="navigation"] > a',
  );
  devLog("navs", navs);

  navs.forEach((nav) => {
    const href = nav.getAttribute("href");
    const label = nav.getAttribute("aria-label");
    if (href && label) {
      const hidden = GM_getValue(label, false);
      const id = GM_registerMenuCommand(
        `${hidden ? "✅" : "❌"} ${label}`,
        () => {
          GM_setValue(label, !hidden);
          initMenu(); // 重新刷新菜单

          applyVisibility();
        },
        { autoClose: false },
      );
      menuIds.push(id);
    }
  });
}
