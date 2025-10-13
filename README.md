# X/Twitter Userscript

## Install

Requires the browser to have the [Tampermonkey](https://www.tampermonkey.net/index.php) plugin installed.

- [Github](https://raw.githubusercontent.com/qzda/x-userscript/main/dist/x-userscript.user.js)
- [Greasy Fork](https://greasyfork.org/zh-CN/scripts/552483-x-userscript)

## Features

- Support hidden Nav items (Support Mobile)

![](./image/demo1.png)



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
