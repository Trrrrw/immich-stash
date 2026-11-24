# 发布与 CI/CD 配置指南

本项目通过 GitHub Actions 完成持续集成与多商店自动发布：

- **CI**（`.github/workflows/ci.yml`）：每次 push 或 PR 到 `main` 时运行版本一致性检查、`typecheck`、`test`、Chromium/Firefox 双端构建与打包验证。
- **Release**（`.github/workflows/release.yml`）：推送 `v*.*.*` 标签后自动执行。
  - **正式版**（如 `v0.2.0`）：发布 GitHub Release，并并行提交至 Chrome Web Store、Microsoft Edge Add-ons 与 Firefox Add-ons (AMO)。
  - **预览版**（如 `v0.2.0-beta.1`、`v0.2.0-rc.1`）：仅发布 GitHub Pre-release（附带构建好的 zip 包），**不触发**商店发布。

## GitHub Environment 与 Secrets 配置

在仓库 **Settings → Environments** 创建名为 `release` 的环境，并配置以下 Secrets：

### 1. Chrome Web Store（API v2）

| Secret | 获取方式 |
| --- | --- |
| `CWS_PUBLISHER_ID` | Chrome Web Store Developer Dashboard → **Account** 页面中的 Publisher ID |
| `CWS_CLIENT_ID` | Google Cloud Console 启用 Chrome Web Store API 后创建的 OAuth Desktop / Web Client ID |
| `CWS_CLIENT_SECRET` | 对应 OAuth Client 的 Client Secret |
| `CWS_REFRESH_TOKEN` | 使用 `https://www.googleapis.com/auth/chromewebstore` scope 授权换取的 Refresh Token |

> 扩展 ID 已默认固定为 `ifeblafdaflkbgbofippkanpdhjjadki`。

### 2. Microsoft Edge Add-ons（Publish API v1.1）

| Secret | 获取方式 |
| --- | --- |
| `EDGE_PRODUCT_ID` | Partner Center 扩展概览页中的 Product ID（UUID） |
| `EDGE_CLIENT_ID` | Partner Center → **Publish API** 启用后生成的 Client ID |
| `EDGE_API_KEY` | Partner Center → **Publish API** 生成的 API Key |

### 3. Firefox Add-ons / AMO（API v5）

| Secret | 获取方式 |
| --- | --- |
| `AMO_JWT_ISSUER` | [AMO API Keys](https://addons.mozilla.org/developers/addon/api/key/) 页面中的 JWT issuer |
| `AMO_JWT_SECRET` | 同页面中的 JWT secret |

> Add-on ID 已默认固定为 `immich-stash@trrw.cn`。发布时会自动上传 `release_notes`（`en-US` / `zh-CN` 双语）以及 `source.zip` 源码包供 Mozilla 审核复现构建。

## 版本号递增规范（Semantic Versioning）

版本号采用 `MAJOR.MINOR.PATCH`（如 `0.2.0`）：

- **PATCH（第三位，`0.2.0` → `0.2.1`）**：仅包含 Bug 修复、文案润色、样式微调、CI/构建脚本优化等向下兼容的小改动。
- **MINOR（第二位，`0.1.0` → `0.2.0`）**：新增向下兼容的功能或平台支持（例如新增 Firefox 支持、新网站原图适配器、新的设置项或交互能力）。
- **MAJOR（第一位，`0.x.y` → `1.0.0` → `2.0.0`）**：达到长期稳定里程碑进入 `1.0.0`，或引入不兼容的重大改动（如配置结构迁移、权限范围重大调整、最低浏览器版本大幅提高）。
- **预览版（Pre-release）**：在目标版本号后加后缀（如 `0.3.0-beta.1`、`0.3.0-rc.1`），仅发 GitHub Pre-release，不提交商店。

## 常规发版流程

### 发布正式版（触发三端商店）

1. 更新 `package.json` 与 `public/manifest.json` 的 `version`（例如改为 `0.2.0`）。
2. 在根目录 `CHANGELOG.md` 中添加对应的双语小节：
   ```markdown
   ## [0.2.0] - YYYY-MM-DD

   ### English
   - ...

   ### 简体中文
   - ...
   ```
3. 提交并打标签推送：
   ```sh
   git commit -am "chore(release): v0.2.0"
   git tag v0.2.0
   git push origin main --tags
   ```

### 发布预览版（仅 GitHub Pre-release）

1. 确保 `public/manifest.json` 的 `version` 为目标基础版本（如 `0.2.0`，Chrome 不支持在 manifest 中写 `-beta.1`），`package.json` 可保持 `0.2.0` 或写 `0.2.0-beta.1`。
2. `CHANGELOG.md` 中可写可不写（未写时会自动回退用上一个 tag 以来的 commit 列表）。
3. 打预发布标签并推送：
   ```sh
   git tag v0.2.0-beta.1
   git push origin v0.2.0-beta.1
   ```

## 关于更新说明同步

- **GitHub Release**：直接使用 `CHANGELOG.md` 中的完整双语内容。
- **Firefox Add-ons (AMO)**：API 原生支持多语言 `release_notes`，自动写入 `en-US` 与 `zh-CN`。
- **Microsoft Edge Add-ons**：API 提交审核时的 `notes` 字段会附上英文更新说明供审核参考（商店详情页的 "What's New" 如需展示，可在 Partner Center 粘贴对应语言）。
- **Chrome Web Store**：Publish API v2 目前不提供用户侧 "What's New" 字段，如需展示可在 Chrome 开发者后台补充。
