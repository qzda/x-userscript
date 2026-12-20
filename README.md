# X/Twitter Clear

## Features

- Support hidden Nav items
- Support hidden Sidebar

![](./image/demo1.png)

## Install

Requires the browser to have the [Tampermonkey](https://www.tampermonkey.net/index.php) plugin installed.

- [Github](https://github.com/qzda/x-userscript/releases/latest/download/x-userscript.user.js)
- [Greasy Fork](https://greasyfork.org/zh-CN/scripts/552483-x-userscript)

## Dev

This project is built using [Bun](https://bun.sh/).

```bash
bun i
bun dev
# $ NODE_ENV=dev bun run ./build.ts
# 🧹  Cleaned up dist directory.
# 🔥  Built user-script.
# 📦  Bundled     => dist/x-userscript.user.js
```

Add the `dist/x-userscript.user.js` file to Tampermonkey.
