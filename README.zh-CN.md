<p align="center">
  <img src="public/icons/immich-logo.svg" width="72" height="72" alt="Immich 图标">
</p>

<h1 align="center">Immich Stash</h1>

<p align="center">
  <a href="#安装"><img src="https://img.shields.io/badge/Chromium-120%2B-4285F4?logo=googlechrome&amp;logoColor=white" alt="Chromium 120+"></a>
  <a href="#firefox"><img src="https://img.shields.io/badge/Firefox-153%2B-FF7139?logo=firefoxbrowser&amp;logoColor=white" alt="Firefox 153+"></a>
  <a href="public/manifest.json"><img src="https://img.shields.io/badge/Manifest-V3-4CAF50" alt="Manifest V3"></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&amp;logoColor=white" alt="TypeScript"></a>
  <a href="package.json"><img src="https://img.shields.io/badge/pnpm-12.17.0-F69220?logo=pnpm&amp;logoColor=white" alt="pnpm 12.17.0"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue" alt="许可证：MIT"></a>
  <a href="https://openai.com/codex/"><img src="https://vibecoded.fyi/badges/flat/agents/codex.svg" alt="Coded with Codex"></a>
</p>

<p align="center">把喜欢的网页图片，保存到自己的 Immich 图库。</p>

<p align="center"><a href="https://github.com/Trrrrw/immich-stash">GitHub</a> · <a href="https://github.com/Trrrrw/immich-stash/issues">问题反馈</a> · <a href="README.md">English</a> · 简体中文</p>

在图片上右键，选择 **保存到 Immich**，继续浏览。Immich Stash 会优先寻找更高质量的图片，保留下载文件的原始字节，直接上传到你的服务器。

一个独立开发的 Chromium / Firefox 扩展，使用 TypeScript、Manifest V3 和原生 HTML/CSS，无运行时依赖、遥测或云端账号。

## 功能

- **更好的图片来源。** 普通网站尝试 `<img srcset>` 中最大的候选图片；X / Twitter 和 Pixiv 提供专用图片适配。
- **自己的图库和相册。** 连接自部署的 HTTP 或 HTTPS Immich 服务器，选择默认保存相册。
- **保留文件原样。** 不重新编码，识别 JPEG、PNG、WebP、GIF 等图片格式，最终以服务器支持为准；重复资源由 Immich 识别。
- **可选来源记录。** 在图片描述中仅保存来源页面链接；遇到重复资源时保留已有描述。
- **简洁的原生界面。** 支持中英双语、跟随系统或手动切换深浅色、设置自动保存、服务器信息和网页内保存提示。

## 安装

支持 Chromium **120+** 或 Firefox **153+**。

<p>
  <a href="https://chromewebstore.google.com/detail/immich-stash/ifeblafdaflkbgbofippkanpdhjjadki"><img src="docs/badges/chrome-web-store.png" height="40" alt="从 Chrome 应用商店安装 Immich Stash"></a>
  <a href="https://microsoftedge.microsoft.com/addons/detail/immich-stash/edebaiigfmafcbdhejijkoilngbeoafd"><img src="docs/badges/microsoft-edge-add-ons.png" height="40" alt="从 Microsoft Edge 加载项安装 Immich Stash"></a>
  <a href="https://addons.mozilla.org/zh-CN/firefox/addon/immich-stash/"><img src="docs/badges/firefox-add-ons.png" height="40" alt="从 Firefox 附加组件安装 Immich Stash"></a>
</p>

## 本地构建与加载

安装 [Node.js](https://nodejs.org/) **22.12+** 和 pnpm **12.17.0**，下载[项目源码](https://github.com/Trrrrw/immich-stash)，在项目目录运行：

```sh
pnpm install --frozen-lockfile
```

### Chromium

```sh
pnpm build
```

1. 打开 `chrome://extensions`，启用 **开发者模式**。
2. 点击 **加载已解压的扩展程序**，选择生成的 **`dist/`** 目录。
3. 将 Immich Stash 固定到工具栏，打开扩展并连接服务器。

重新构建后，在浏览器扩展管理页点击扩展卡片上的 **重新加载**。

### Firefox

```sh
pnpm build:firefox
```

打开 `about:debugging#/runtime/this-firefox`，点击 **临时载入附加组件**，选择 **`dist-firefox/manifest.json`**。重新构建后，在同一页面点击 **重新载入**。

临时附加组件在 Firefox 重启后需要重新载入。长期安装需要 Mozilla 签名；临时载入无需修改签名检查设置。

## 连接与保存

1. 在 Immich 账户设置中创建 API Key，按下表授予所需权限。
2. 输入服务器地址和密钥，点击 **连接**。地址示例：`https://immich.example.com` 或 `http://nas:2283`，也接受以 `/api` 结尾的地址。
3. 按需在 **设置** 中选择默认相册或 **每次询问**，并启用来源记录。设置自动保存；初始化时未填写完的连接信息也会在关闭 Popup 后保留。
4. 在网页图片上右键，选择 **保存到 Immich**。

任务写入队列后，网页右上角短暂显示“已添加到队列”。Popup 主页显示进行中的任务数，点击即可进入独立保存列表，查看每张图片的排队、下载、上传状态和最终结果，失败任务可重试，也可清除已结束的记录。已结束记录默认保留 7 天，可在设置中改为 1 小时、1 天、7 天、30 天或永久保留；到期只删除记录，不影响进行中的任务和图库图片。

### API Key 权限

| 权限                | 用途                         |
| ------------------- | ---------------------------- |
| `asset.upload`      | 上传图片                     |
| `album.read`        | 连接服务器并获取相册列表     |
| `albumAsset.create` | 保存到默认相册               |
| `asset.update`      | 为新上传的图片记录来源链接   |
| `asset.statistics`  | 可选：主页显示图片和视频数量 |
| `user.read`         | 可选：主页显示已用存储和配额 |

无需授予所有权限。缺少可选统计权限时，对应信息显示为不可用，不影响保存。

## 权限与隐私

| 浏览器权限           | 用途                                                 |
| -------------------- | ---------------------------------------------------- |
| `contextMenus`       | 添加图片右键菜单                                     |
| `storage`            | 本地保存设置、连接草稿、保存队列及任务记录 |
| `alarms`            | 唤醒后台以恢复未完成的保存队列                       |
| `declarativeNetRequestWithHostAccess` | 为本扩展的 Pixiv 图片请求补充 Referer |
| `scripting`          | 按需读取选中图片的候选地址、帖子链接，并显示保存提示 |
| 所有 HTTP/HTTPS 网站 | 下载不同网站的图片，并连接任意自部署 Immich 服务器   |

没有常驻 Content Script，设置不通过云端同步。API Key 保存在扩展本地存储中，仅发送到配置的 Immich 服务器；图片和 X 媒体数据请求不携带网站 Cookie 或 Immich 密钥。Pixiv 原图地址查询会携带浏览器中的 Pixiv 登录 Cookie，仅发送至 `www.pixiv.net`；图片下载不携带 Cookie。X 媒体数据请求会把帖子 ID 发送到 X 自身的 `cdn.syndication.twimg.com` 接口。

本地存储不是加密密钥保险箱。HTTP 会明文传输密钥和图片，建议尽可能使用 HTTPS。请填写服务器最终地址，Immich API 请求不接受重定向。

## 开发

```sh
pnpm dev            # 源码变化时重新构建
pnpm typecheck      # TypeScript 类型检查
pnpm test           # 使用 Mock 网络请求运行测试
pnpm build          # 构建并检查 Chromium 产物
pnpm dev:firefox    # 监听源码并构建 Firefox 版
pnpm build:firefox  # 构建并检查 Firefox 产物
```

`pnpm dev` 输出到 `dist/`，`pnpm dev:firefox` 输出到 `dist-firefox/`，修改后需重新加载扩展。网站适配器位于 `src/images/adapters/`，与下载、Immich API 通信和 Popup 代码分离。

测试覆盖 X 媒体匹配及尺寸回退、图片格式和文件名、上传与重复响应、相册和来源记录失败、本地化及保存反馈。

## 功能范围

- X / Twitter 和 Pixiv 使用独立适配器，其他网站使用通用图片提取。
- 仅保存单张图片，不支持视频、批量下载、SVG、`blob:`、`data:`、本地文件、CSS 背景和 `<picture>` 来源。
- 保存任务按顺序处理，队列和记录保存在扩展本地，关闭来源网页、重开浏览器或重新加载扩展后仍保留。未完成任务会重新执行，不支持字节级断点续传；原图链接失效时会显示失败，可重试。每次询问模式下，未确认相册就关闭网页不会保存。

## 致谢与许可

功能参考 [Immich Web Clipper](https://github.com/paradoxally/immich-web-clipper)，独立实现，并非 Fork。X 图片格式来源及尺寸回退参考 [gallery-dl](https://github.com/mikf/gallery-dl/blob/master/gallery_dl/extractor/twitter.py) 的处理方式；匿名嵌入数据通过 [react-tweet](https://github.com/vercel/react-tweet/blob/main/packages/react-tweet/src/api/fetch-tweet.ts) 同样使用的协议获取。

代码使用 [MIT 许可证](LICENSE)。Immich 官方图标保留上游许可证，详见 [第三方资源声明](public/THIRD_PARTY_NOTICES.md)。本扩展与 Immich 官方无隶属或背书关系。
