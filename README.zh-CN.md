<p align="center">
  <img src="public/icons/immich-logo.svg" width="72" height="72" alt="Immich 图标">
</p>

<h1 align="center">Immich Stash</h1>

<p align="center">把喜欢的网页图片，原样保存到自己的 Immich 图库。</p>

<p align="center">
  <a href="https://github.com/Trrrrw/immich-stash/actions/workflows/ci.yml"><img src="https://github.com/Trrrrw/immich-stash/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="#安装"><img src="https://img.shields.io/badge/Chromium-120%2B-4285F4?logo=googlechrome&amp;logoColor=white" alt="Chromium 120+"></a>
  <a href="#安装"><img src="https://img.shields.io/badge/Firefox-153%2B-FF7139?logo=firefoxbrowser&amp;logoColor=white" alt="Firefox 153+"></a>
  <a href="public/manifest.json"><img src="https://img.shields.io/badge/Manifest-V3-4CAF50" alt="Manifest V3"></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&amp;logoColor=white" alt="TypeScript"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue" alt="许可证：MIT"></a>
</p>

<p align="center">
  <a href="https://github.com/Trrrrw/immich-stash/releases">版本发布</a> ·
  <a href="CHANGELOG.md">更新日志</a> ·
  <a href="https://github.com/Trrrrw/immich-stash/issues">问题反馈</a> ·
  <a href="README.md">English</a> ·
  简体中文
</p>

在网页图片上右键，选择 **保存到 Immich**，然后继续浏览。Immich Stash 会自动寻找可用的最高画质版本，不经二次压缩、保留原始文件字节，直接上传到你自己的 Immich 服务器。

这是一个独立开发的 Chromium / Firefox 浏览器扩展，基于 TypeScript、Manifest V3 与原生 HTML/CSS 构建，无运行时依赖、无遥测统计、无需云端账号。

## 安装

需要 **Chromium 120+** 或 **Firefox 153+**。

<p>
  <a href="https://chromewebstore.google.com/detail/immich-stash/ifeblafdaflkbgbofippkanpdhjjadki"><img src="docs/badges/chrome-web-store.png" height="40" alt="从 Chrome 应用商店安装 Immich Stash"></a>
  <a href="https://microsoftedge.microsoft.com/addons/detail/immich-stash/edebaiigfmafcbdhejijkoilngbeoafd"><img src="docs/badges/microsoft-edge-add-ons.png" height="40" alt="从 Microsoft Edge 加载项安装 Immich Stash"></a>
  <a href="https://addons.mozilla.org/zh-CN/firefox/addon/immich-stash/"><img src="docs/badges/firefox-add-ons.png" height="40" alt="从 Firefox 附加组件安装 Immich Stash"></a>
</p>

也可以在 [GitHub Releases](https://github.com/Trrrrw/immich-stash/releases) 下载正式版或预览版构建包。

## 核心功能

- **优先获取高质量原图。** 普通网页自动尝试 `<img srcset>` 中分辨率最高的候选图，并为 **X / Twitter** 与 **Pixiv** 提供专用原图适配。
- **保留原始文件，无损直传。** 不重新编码，识别 JPEG、PNG、WebP、GIF 等服务器支持的图片格式；重复图片由 Immich 自动去重。
- **灵活的相册归类。** 支持仅保存到图库、指定默认相册，或开启 **每次询问**——网页内相册选择器支持搜索，并按网站记住你上次选过的相册。
- **可选来源记录。** 在图片描述中自动写入来源网页链接；遇到重复资源时保留原有描述。
- **持久化后台保存队列。** 任务按顺序执行，关闭网页、重启浏览器或重载扩展后队列依然保留。可在独立保存列表中查看进度、重试失败任务，并设置已结束记录的保留时长（1 小时至永久）。
- **轻量原生界面。** 支持中英双语、跟随系统/浅色/深色外观、设置自动保存、实时连接状态检查与图库概览统计。

## 快速开始

1. 在 Immich 账户设置中创建 API Key，按下表授予所需权限。
2. 打开扩展 Popup，填写服务器地址（例如 `https://immich.example.com` 或 `http://nas:2283`，以 `/api` 结尾同样支持）和 API Key，点击 **连接**。
3. 按需在 **设置** 中选择默认相册或 **每次询问**，并配置来源记录和记录保留时长。所有修改自动保存。
4. 在网页图片上右键，选择 **保存到 Immich**。

任务入队后，网页右上角会短暂显示“已添加到队列”。Popup 主页显示进行中的任务数，点击即可进入独立保存列表查看排队、下载、上传进度，支持失败重试与清除已结束记录。

### API Key 权限

| 权限                | 用途                               |
| ------------------- | ---------------------------------- |
| `asset.upload`      | 上传图片                           |
| `album.read`        | 验证连接并获取相册列表             |
| `albumAsset.create` | 可选：将上传的图片加入指定相册     |
| `asset.update`      | 可选：为新上传图片记录来源链接     |
| `asset.statistics`  | 可选：主页显示图片和视频数量       |
| `user.read`         | 可选：主页显示已用存储空间和配额   |

仅需 `asset.upload` 与 `album.read` 即可完成连接和保存到图库；缺少可选统计权限时，对应项显示为“暂不可用”，不影响保存。

## 权限与隐私

| 浏览器权限                            | 用途                                                       |
| ------------------------------------- | ---------------------------------------------------------- |
| `contextMenus`                        | 添加图片右键菜单项 **保存到 Immich**                       |
| `storage`                             | 在本地保存设置、连接草稿、保存队列与任务记录               |
| `alarms`                              | 唤醒后台 Worker 以恢复未完成的队列任务                     |
| `declarativeNetRequestWithHostAccess` | 为本扩展的 Pixiv 图片下载请求补充必要的 `Referer` 请求头   |
| `scripting`                           | 按需读取选中图片的候选地址与帖子链接，并在网页内显示交互卡片 |
| 所有 HTTP/HTTPS 网站                  | 从不同网站下载图片，并连接任意自部署 Immich 服务器         |

- **没有常驻 Content Script**，设置也不通过云端同步。
- API Key 仅保存在扩展本地存储中，且只发送到你配置的 Immich 服务器。
- 普通图片下载与 X 媒体数据请求不携带网站 Cookie 或 Immich 密钥；X 媒体查询仅将帖子 ID 发送至 X 官方的 `cdn.syndication.twimg.com` 接口。
- Pixiv 原图地址查询仅向 `www.pixiv.net` 携带浏览器中的 Pixiv 登录 Cookie；实际图片下载不携带 Cookie。
- 浏览器本地存储并非加密密钥库，HTTP 会明文传输密钥和图片，建议尽量使用 HTTPS。Immich API 请求不接受重定向，请填写服务器的最终地址。

## 本地构建与加载

需要 [Node.js](https://nodejs.org/) **22.12+** 与 **pnpm 12.17.0**：

```sh
pnpm install --frozen-lockfile
```

### Chromium

```sh
pnpm build
```

1. 打开 `chrome://extensions`，开启 **开发者模式**。
2. 点击 **加载已解压的扩展程序**，选择 **`dist/`** 目录。
3. 重新构建后，在扩展卡片上点击 **重新加载**。

### Firefox

```sh
pnpm build:firefox
```

打开 `about:debugging#/runtime/this-firefox`，点击 **临时载入附加组件**，选择 **`dist-firefox/manifest.json`**。重新构建后在同一页面点击 **重新载入**。

## 开发

```sh
pnpm dev            # 监听源码并构建 Chromium 产物（dist/）
pnpm dev:firefox    # 监听源码并构建 Firefox 产物（dist-firefox/）
pnpm typecheck      # TypeScript 类型检查
pnpm test           # 使用 Mock 网络请求运行单元测试
pnpm build          # 构建并校验 Chromium 产物
pnpm build:firefox  # 构建并校验 Firefox 产物
pnpm check:version  # 校验 package.json 与 manifest.json 版本号一致
pnpm package        # 打包 Chromium、Firefox 与源码压缩包
```

网站适配器位于 `src/images/adapters/`，与下载、Immich API 通信及 Popup 界面解耦。CI/CD 与多商店自动发布配置说明见 [docs/release.md](docs/release.md)。

## 功能范围

- **X / Twitter** 与 **Pixiv** 使用独立适配器，其他网站使用通用 `<img srcset>` / 图片链接提取。
- 仅保存单张 HTTP/HTTPS 图片，不支持视频、批量下载、SVG、`blob:`、`data:`、本地文件、CSS 背景图与 `<picture>` 来源。
- 中断的任务会重新开始执行，不支持字节级断点续传；来源链接失效时会标记失败并支持重试。“每次询问”模式下，未确认相册即关闭网页不会触发保存。

## 致谢与许可

灵感来自 [Immich Web Clipper](https://github.com/paradoxally/immich-web-clipper)，为完全独立实现而非 Fork。X 图片格式选择与尺寸回退参考 [gallery-dl](https://github.com/mikf/gallery-dl/blob/master/gallery_dl/extractor/twitter.py)，匿名嵌入数据协议参考 [react-tweet](https://github.com/vercel/react-tweet/blob/main/packages/react-tweet/src/api/fetch-tweet.ts)。

代码基于 [MIT 许可证](LICENSE) 开源。Immich 官方图标保留上游许可证，详见 [第三方资源声明](public/THIRD_PARTY_NOTICES.md)。本扩展与 Immich 官方无隶属或背书关系。
