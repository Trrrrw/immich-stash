# Changelog

All notable changes to Immich Stash are documented in this file.

Each release section includes both `English` and `简体中文` subsections so GitHub Releases and browser stores stay in sync.

## [Unreleased]

### English

### 简体中文

## [0.2.0] - 2026-11-24

### English
- Add full Firefox 153+ extension support with a dedicated Manifest V3 build and popup sizing fixes.
- Redesign the popup, in-page album picker, and save toast with unified light/dark themes, quick server link, API key visibility toggle, and clearer queue status.
- Isolate pending "Ask every time" album requests per tab so concurrent tabs never overwrite or block each other.
- Refine English and Simplified Chinese UI copy, extension descriptions, and documentation.
- Add automated CI verification and multi-store release workflows.

### 简体中文
- 新增完整的 Firefox 153+ 扩展支持及独立 Manifest V3 构建，并修复 Firefox Popup 宽度与裁切问题。
- 全面重设计 Popup、网页内相册选择器与保存提示卡片：统一浅色/深色主题视觉、新增服务器快捷直达、API Key 显示切换与更直观的保存队列状态展示。
- 隔离“每次询问”模式下各标签页的相册选择请求与并发锁，避免跨标签页互相覆盖或阻塞。
- 全面润色中英双语界面文案、扩展简介与说明文档。
- 新增自动化 CI 校验与三端商店自动发布工作流。

## [0.1.0] - 2026-11-17

### English
- Initial store verification release for Chromium 120+.
- Save web images directly to a self-hosted Immich server with original-image adapters for X / Twitter and Pixiv.
- Support default albums, per-site album memory in "Ask every time" mode, optional source links, and a persistent serial save queue.

### 简体中文
- 首个 Chromium 120+ 商店验证版本。
- 支持右键保存网页图片至自部署 Immich 服务器，内置 X / Twitter 与 Pixiv 原图适配。
- 支持默认相册、“每次询问”模式下按网站记忆上次相册、来源链接记录及持久化串行保存队列。
