import { devLog } from "../utils/log";

export function applyVisibility() {
  devLog("applyVisibility");

  const navs = document.querySelectorAll<HTMLLinkElement>(
    'nav[role="navigation"] > a',
  );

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
