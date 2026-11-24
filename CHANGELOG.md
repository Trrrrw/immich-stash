# Changelog

All notable changes to Immich Stash are documented in this file.

Each release section includes both `English` and `简体中文` subsections so GitHub Releases and browser stores stay in sync.

## [Unreleased]

### English
- Add automated CI verification and multi-store release workflows.

### 简体中文
- 新增自动化 CI 校验与三端商店自动发布工作流。

## [0.1.0] - 2026-11-17

### English
- Initial release for Chromium 120+ and Firefox 153+.
- Save web images to a self-hosted Immich server directly from the right-click context menu.
- Fetch higher-quality candidates from `<img srcset>`, with dedicated original-image adapters for X / Twitter and Pixiv.
- Support default albums, per-site album memory in "Ask every time" mode, and optional source page links in image descriptions.
- Add a persistent serial save queue, standalone save list, retry controls, and configurable finished-record retention.
- Include English and Simplified Chinese UI with system, light, and dark themes.

### 简体中文
- 首个正式版本，支持 Chromium 120+ 与 Firefox 153+。
- 在网页图片上右键即可直接保存到自部署的 Immich 服务器。
- 自动尝试 `<img srcset>` 中更高分辨率的图片，并为 X / Twitter 与 Pixiv 提供专用原图适配。
- 支持默认相册、“每次询问”模式下按网站记忆上次相册，以及在图片描述中记录来源链接。
- 提供持久化串行保存队列、独立保存列表、失败重试与已结束记录保留时长设置。
- 内置中英双语界面，支持跟随系统、浅色与深色主题。
