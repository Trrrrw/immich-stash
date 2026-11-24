<p align="center">
  <img src="public/icons/immich-logo.svg" width="72" height="72" alt="Immich logo">
</p>

<h1 align="center">Immich Stash</h1>

<p align="center">Save web images straight to your self-hosted Immich library.</p>

<p align="center">
  <a href="https://github.com/Trrrrw/immich-stash/actions/workflows/ci.yml"><img src="https://github.com/Trrrrw/immich-stash/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="#install"><img src="https://img.shields.io/badge/Chromium-120%2B-4285F4?logo=googlechrome&amp;logoColor=white" alt="Chromium 120+"></a>
  <a href="#install"><img src="https://img.shields.io/badge/Firefox-153%2B-FF7139?logo=firefoxbrowser&amp;logoColor=white" alt="Firefox 153+"></a>
  <a href="public/manifest.json"><img src="https://img.shields.io/badge/Manifest-V3-4CAF50" alt="Manifest V3"></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&amp;logoColor=white" alt="TypeScript"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue" alt="License: MIT"></a>
</p>

<p align="center">
  <a href="https://github.com/Trrrrw/immich-stash/releases">Releases</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="https://github.com/Trrrrw/immich-stash/issues">Issues</a> ·
  English ·
  <a href="README.zh-CN.md">简体中文</a>
</p>

Right-click an image, choose **Save to Immich**, and keep browsing. Immich Stash fetches the highest-quality version it can find, keeps the downloaded file bytes untouched, and uploads directly to your own Immich server.

Built with TypeScript, Manifest V3, and native HTML/CSS for both Chromium and Firefox—with zero runtime dependencies, no telemetry, and no cloud account.

## Install

Requires **Chromium 120+** or **Firefox 153+**.

<p>
  <a href="https://chromewebstore.google.com/detail/immich-stash/ifeblafdaflkbgbofippkanpdhjjadki"><img src="docs/badges/chrome-web-store.png" height="40" alt="Get Immich Stash from the Chrome Web Store"></a>
  <a href="https://microsoftedge.microsoft.com/addons/detail/immich-stash/edebaiigfmafcbdhejijkoilngbeoafd"><img src="docs/badges/microsoft-edge-add-ons.png" height="40" alt="Get Immich Stash from Microsoft Edge Add-ons"></a>
  <a href="https://addons.mozilla.org/en-US/firefox/addon/immich-stash/"><img src="docs/badges/firefox-add-ons.png" height="40" alt="Get Immich Stash from Firefox Add-ons"></a>
</p>

Pre-built archives (including pre-releases) are also available on [GitHub Releases](https://github.com/Trrrrw/immich-stash/releases).

## Features

- **Higher-quality image fetching.** Selects the largest `<img srcset>` candidate on regular websites, with dedicated original-image adapters for **X / Twitter** and **Pixiv**.
- **Original bytes preserved.** No re-encoding. Recognizes JPEG, PNG, WebP, GIF, and other formats accepted by your server, while Immich handles duplicate detection.
- **Flexible album selection.** Save to your library, assign a default album, or use **Ask every time**—the in-page picker supports search and remembers your last album per website.
- **Optional source links.** Record the source page URL in the image description without overwriting existing descriptions on duplicate assets.
- **Persistent save queue.** Tasks run sequentially in the background and survive closing tabs, restarting the browser, or reloading the extension. Inspect progress, retry failures, and configure finished-record retention (1 hour to forever) in the standalone save list.
- **Lightweight native UI.** English and Simplified Chinese, system/light/dark themes, automatic settings saving, live connection checks, and library overview stats.

## Quick Start

1. In your Immich account settings, create an API key with the permissions listed below.
2. Open the Immich Stash popup, enter your server URL (such as `https://immich.example.com` or `http://nas:2283`; trailing `/api` is also accepted) and API key, then click **Connect**.
3. Optionally configure a default album (or **Ask every time**), source link recording, and finished-record retention in **Settings**. Changes save automatically.
4. Right-click any webpage image and choose **Save to Immich**.

When a task enters the queue, a brief **Added to queue** toast appears in the top-right corner. The popup home displays the number of active tasks; click it to open the save list, monitor each item's status, retry failures, or clear finished records.

### API Key Permissions

| Permission          | Purpose                                              |
| ------------------- | ---------------------------------------------------- |
| `asset.upload`      | Upload images                                        |
| `album.read`        | Verify connection and list albums                    |
| `albumAsset.create` | Optional: add uploaded images to an album            |
| `asset.update`      | Optional: write source links to newly uploaded assets|
| `asset.statistics`  | Optional: show photo and video counts on home screen |
| `user.read`         | Optional: show storage usage and quota on home screen|

Only `asset.upload` and `album.read` are required to connect and save to your library. Missing optional stats simply display as unavailable.

## Permissions & Privacy

| Browser permission                    | Purpose                                                                          |
| ------------------------------------- | -------------------------------------------------------------------------------- |
| `contextMenus`                        | Add the **Save to Immich** right-click menu item                                 |
| `storage`                             | Store settings, connection drafts, save queue, and task history locally          |
| `alarms`                              | Wake the background worker to resume unfinished queue tasks                      |
| `declarativeNetRequestWithHostAccess` | Attach the required `Referer` header to this extension's Pixiv image requests    |
| `scripting`                           | Inspect the clicked image's candidates/post link and render the in-page UI on demand |
| All HTTP/HTTPS sites                  | Download images across websites and connect to any self-hosted Immich instance   |

- **No persistent content script** and **no cloud sync**.
- Your API key is stored in local extension storage and sent only to your configured Immich server.
- Image downloads and X metadata requests omit website cookies and the Immich API key. X metadata queries send only the post ID to X's `cdn.syndication.twimg.com` endpoint.
- Pixiv original-URL lookups send your browser's Pixiv session cookies only to `www.pixiv.net`; the actual image download omits cookies.
- Local extension storage is not an encrypted vault, and HTTP transmits credentials and images in plaintext—prefer HTTPS whenever possible. Immich API redirects are rejected, so enter the server's final address.

## Build & Load Locally

Requires [Node.js](https://nodejs.org/) **22.12+** and **pnpm 12.17.0**:

```sh
pnpm install --frozen-lockfile
```

### Chromium

```sh
pnpm build
```

1. Open `chrome://extensions` and enable **Developer mode**.
2. Click **Load unpacked** and select **`dist/`**.
3. Click **Reload** on the extension card after rebuilding.

### Firefox

```sh
pnpm build:firefox
```

Open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on**, and select **`dist-firefox/manifest.json`**. Reload from the same page after rebuilding.

## Development

```sh
pnpm dev            # Watch and rebuild Chromium bundle (dist/)
pnpm dev:firefox    # Watch and rebuild Firefox bundle (dist-firefox/)
pnpm typecheck      # Run TypeScript type checks
pnpm test           # Run unit tests with mocked network requests
pnpm build          # Build and validate Chromium bundle
pnpm build:firefox  # Build and validate Firefox bundle
pnpm check:version  # Verify package.json and manifest.json versions match
pnpm package        # Create Chromium, Firefox, and source zip archives
```

Site adapters live in `src/images/adapters/`, decoupled from downloading, Immich API calls, and popup UI. See [docs/release.md](docs/release.md) for the CI/CD and multi-store release process.

## Scope & Limitations

- Dedicated adapters exist for **X / Twitter** and **Pixiv**; other websites use generic `<img srcset>` / URL extraction.
- Saves individual HTTP/HTTPS images only. Videos, batch downloads, SVG, `blob:`, `data:`, local files, CSS background images, and `<picture>` sources are not supported.
- Interrupted tasks restart from the beginning rather than resuming partial bytes; expired source URLs fail and can be retried. Closing a page before confirming an album in **Ask every time** mode cancels that save.

## Acknowledgments & License

Inspired by [Immich Web Clipper](https://github.com/paradoxally/immich-web-clipper) (independently implemented, not a fork). X media format selection and size fallbacks follow [gallery-dl](https://github.com/mikf/gallery-dl/blob/master/gallery_dl/extractor/twitter.py), using the anonymous embed metadata protocol also used by [react-tweet](https://github.com/vercel/react-tweet/blob/main/packages/react-tweet/src/api/fetch-tweet.ts).

Licensed under the [MIT License](LICENSE). The official Immich logo retains its upstream license; see [third-party notices](public/THIRD_PARTY_NOTICES.md). This project is not affiliated with or endorsed by Immich.
