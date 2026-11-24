# Store Listing Copy / 商店简介文案

本文件存放用于 **Chrome Web Store**、**Microsoft Edge Add-ons** 与 **Firefox Add-ons (AMO)** 的中英双语商店简介，可直接按地区复制到各商店后台。

---

## English (`en` / `en-US`)

### Short Description (Summary, ≤ 132 chars)

Save web images directly to your self-hosted Immich library, with original-quality support for X and Pixiv.

### Detailed Description

Right-click any image on the web, choose **Save to Immich**, and keep browsing. Immich Stash downloads the highest-quality version it can find, preserves the original file bytes without re-encoding, and uploads straight to your own Immich server.

#### Key Features

- **Higher-quality image fetching**
  Automatically picks the largest candidate from `<img srcset>` on regular websites, with dedicated original-image adapters for **X / Twitter** and **Pixiv**.
- **Unchanged original files**
  Uploads downloaded bytes as-is—no re-encoding or quality loss. Supports JPEG, PNG, WebP, GIF, and other formats accepted by your Immich server, while letting Immich handle duplicate detection.
- **Flexible album organization**
  Save directly to your library, pick a default album, or switch to **Ask every time**—which remembers the last album you chose for each website.
- **Optional source links**
  Automatically record the source webpage URL in the asset description while preserving existing descriptions on duplicate images.
- **Reliable background queue**
  Saves run sequentially in a persistent queue that survives closing tabs, restarting your browser, or reloading the extension. Track progress, retry failed tasks, and configure how long finished records stay in the save list.
- **Clean, native experience**
  Built with TypeScript, Manifest V3, and native HTML/CSS. Supports English and Simplified Chinese, system/light/dark appearance, live connection status, and library overview stats.

#### Privacy & Local-First Design

- **No cloud account, no telemetry, no third-party servers.**
- Your Immich server URL and API key stay in local browser storage and are sent only to your configured server.
- No persistent content scripts—page inspection runs only when you trigger a save.
- Open source under the MIT License: https://github.com/Trrrrw/immich-stash

#### Setup

1. Create an API key in your Immich account settings (required: `asset.upload`, `album.read`; optional: `albumAsset.create`, `asset.update`, `asset.statistics`, `user.read`).
2. Open the Immich Stash popup, enter your server URL (HTTP or HTTPS) and API key, and click **Connect**.
3. Right-click any webpage image and choose **Save to Immich**.

> Note: Immich Stash is an independent open-source project and is not affiliated with or endorsed by Immich.

---

## 简体中文 (`zh_CN` / `zh-CN`)

### 一句话简介（≤ 132 字符）

将网页图片直接保存到自部署的 Immich 图库，自动优先获取高质量图片，并支持 X 与 Pixiv 原图。

### 详细介绍

在网页图片上右键，选择 **保存到 Immich**，然后继续浏览。Immich Stash 会自动寻找可用的最高画质版本，不经二次压缩、保留原始文件字节，直接上传到你自己的 Immich 服务器。

#### 核心功能

- **优先获取高质量原图**
  普通网页自动选取 `<img srcset>` 中分辨率最高的候选图，并为 **X / Twitter** 与 **Pixiv** 提供专用原图解析。
- **保留原始文件，无损直传**
  不重新编码，原样上传 JPEG、PNG、WebP、GIF 等 Immich 支持的图片格式；重复图片交由 Immich 自动识别。
- **灵活的相册归类**
  支持仅保存到图库、指定默认相册，或开启 **每次询问** 模式——在网页内快速搜索并选择相册，且会按网站记住上次选过的相册。
- **可选记录来源链接**
  可将图片所在网页地址写入 Immich 图片描述；遇到重复图片时不会覆盖已有描述。
- **持久化后台保存队列**
  任务按顺序在后台执行，关闭网页、重启浏览器或重载扩展后队列依然保留。独立保存列表支持查看进度、失败重试，并可自定义已结束记录的保留时长。
- **轻量原生界面**
  使用 TypeScript、Manifest V3 与原生 HTML/CSS 构建，无第三方运行时依赖。支持中英双语、跟随系统/浅色/深色外观、实时连接状态检查与图库概览统计。

#### 隐私与本地优先

- **无云端账号、无遥测统计、无中转服务器。**
- 服务器地址与 API Key 仅保存在浏览器本地扩展存储中，且只发送给你配置的 Immich 服务器。
- 不注入常驻页面脚本，仅在你主动点击保存时按需读取当前图片信息。
- MIT 开源协议：https://github.com/Trrrrw/immich-stash

#### 快速开始

1. 在 Immich 账户设置中创建 API Key（基础权限：`asset.upload`、`album.read`；按需勾选：`albumAsset.create`、`asset.update`、`asset.statistics`、`user.read`）。
2. 点击工具栏中的 Immich Stash 图标，输入服务器地址（支持 HTTP / HTTPS）与 API Key，点击 **连接**。
3. 在任意网页图片上右键，选择 **保存到 Immich** 即可。

> 说明：Immich Stash 为独立开源项目，与 Immich 官方无隶属或背书关系。
