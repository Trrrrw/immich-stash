<p align="center">
  <img src="public/icons/immich-logo.svg" width="72" height="72" alt="Immich logo">
</p>

<h1 align="center">Immich Stash</h1>

<p align="center">
  <a href="#install"><img src="https://img.shields.io/badge/Chromium-120%2B-4285F4?logo=googlechrome&amp;logoColor=white" alt="Chromium 120+"></a>
  <a href="#firefox"><img src="https://img.shields.io/badge/Firefox-153%2B-FF7139?logo=firefoxbrowser&amp;logoColor=white" alt="Firefox 153+"></a>
  <a href="public/manifest.json"><img src="https://img.shields.io/badge/Manifest-V3-4CAF50" alt="Manifest V3"></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&amp;logoColor=white" alt="TypeScript"></a>
  <a href="package.json"><img src="https://img.shields.io/badge/pnpm-12.17.0-F69220?logo=pnpm&amp;logoColor=white" alt="pnpm 12.17.0"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue" alt="License: MIT"></a>
  <a href="https://openai.com/codex/"><img src="https://vibecoded.fyi/badges/flat/agents/codex.svg" alt="Coded with Codex"></a>
</p>

<p align="center">Save images from the web to your own Immich library.</p>

<p align="center"><a href="https://github.com/Trrrrw/immich-stash">GitHub</a> · <a href="https://github.com/Trrrrw/immich-stash/issues">Issues</a> · English · <a href="README.zh-CN.md">简体中文</a></p>

Right-click an image, choose **Save to Immich**, and keep browsing. Immich Stash looks for a higher-quality version before saving, keeps the downloaded bytes unchanged, and uploads directly to your server.

An independent Chromium and Firefox extension, built with TypeScript, Manifest V3, and native HTML/CSS. No runtime dependencies, telemetry, or cloud account.

## Features

- **Better image sources.** Tries the largest `<img srcset>` candidate on ordinary websites, with dedicated X / Twitter and Pixiv adapters.
- **Your library, your albums.** Connect to a self-hosted HTTP or HTTPS Immich server and choose a default album.
- **Unchanged image files.** No re-encoding. Recognizes JPEG, PNG, WebP, GIF, and other image formats supported by the server; Immich handles duplicate detection.
- **Optional source links.** Save the source page URL as the image description. Existing descriptions on duplicate assets are preserved.
- **A small, native interface.** English and Simplified Chinese, system/light/dark appearance, automatic settings saving, server information, and in-page save feedback.

## Install

Requires Chromium **120+** or Firefox **153+**.

<p>
  <a href="https://chromewebstore.google.com/detail/immich-stash/ifeblafdaflkbgbofippkanpdhjjadki"><img src="docs/badges/chrome-web-store.png" height="40" alt="Get Immich Stash from the Chrome Web Store"></a>
  <a href="https://microsoftedge.microsoft.com/addons/detail/immich-stash/edebaiigfmafcbdhejijkoilngbeoafd"><img src="docs/badges/microsoft-edge-add-ons.png" height="40" alt="Get Immich Stash from Microsoft Edge Add-ons"></a>
  <a href="https://addons.mozilla.org/en-US/firefox/addon/immich-stash/"><img src="docs/badges/firefox-add-ons.png" height="40" alt="Get Immich Stash from Firefox Add-ons"></a>
</p>

## Build and load locally

With [Node.js](https://nodejs.org/) **22.12+** and pnpm **12.17.0** installed, download [the source](https://github.com/Trrrrw/immich-stash) and run these commands in the project directory:

```sh
pnpm install --frozen-lockfile
```

### Chromium

```sh
pnpm build
```

1. Open `chrome://extensions` and enable **Developer mode**.
2. Choose **Load unpacked** and select the generated **`dist/`** directory.
3. Pin Immich Stash to the toolbar and open it to connect your server.

After rebuilding, click **Reload** on the extension's card in the browser's extension manager.

### Firefox

```sh
pnpm build:firefox
```

Open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on**, and select **`dist-firefox/manifest.json`**. Reload it from the same page after rebuilding.

Temporary add-ons must be loaded again after restarting Firefox. Permanent installation requires Mozilla signing; no signature-check setting needs to be changed for temporary loading.

## Connect and save

1. Create an API key in your Immich account settings with the permissions below.
2. Enter your server address, such as `https://immich.example.com` or `http://nas:2283`, and the key. Click **Connect**. An address ending in `/api` is also accepted.
3. Optionally choose a default album or **Ask every time**, and enable source links in **Settings**. Changes save automatically; unfinished connection details also survive closing the popup.
4. Right-click a webpage image and choose **Save to Immich**.

After a task is stored, a brief “Added to queue” message appears in the top-right corner. The popup home shows the active task count; click it to open the separate save list with each image’s queued, downloading, uploading, and final state. Failed tasks can be retried, and finished records can be cleared. Finished records are kept for 7 days by default; settings offer 1 hour, 1 day, 7 days, 30 days, or forever. Expiration removes only records, leaving active tasks and library images intact.

### API key permissions

| Permission          | Required for                                         |
| ------------------- | ---------------------------------------------------- |
| `asset.upload`      | Uploading images                                     |
| `album.read`        | Connecting and listing albums                        |
| `albumAsset.create` | Saving to a default album                            |
| `asset.update`      | Recording source links on newly uploaded images      |
| `asset.statistics`  | Optional: image and video counts on the home screen  |
| `user.read`         | Optional: storage usage and quota on the home screen |

You do not need to grant all permissions. Missing optional statistics appear as unavailable and do not prevent saving.

## Permissions and privacy

| Browser permission   | Purpose                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------ |
| `contextMenus`       | Add the image context-menu action                                                          |
| `storage`            | Keep settings, connection drafts, the save queue, and task history locally |
| `alarms` | Wake the background worker to recover unfinished saves |
| `declarativeNetRequestWithHostAccess` | Add Referer to this extension's Pixiv image requests |
| `scripting`          | Read the selected image's candidates and post link on demand, and display the save card    |
| All HTTP/HTTPS sites | Download images from different websites and connect to any self-hosted Immich server       |

There is no persistent content script. Settings are not synced to the cloud. The API key is stored in local extension storage and sent only to the configured Immich server; image and X metadata requests omit website cookies and the Immich key. Pixiv original-URL queries include Pixiv login cookies only for `www.pixiv.net`; image downloads omit cookies. X metadata requests send the post ID to X's own `cdn.syndication.twimg.com` endpoint.

Local storage is not an encrypted credential vault. HTTP connections transmit the key and images without encryption; use HTTPS where possible. Enter the server's final address, as Immich API redirects are rejected.

## Development

```sh
pnpm dev            # Rebuild when source files change
pnpm typecheck      # Check TypeScript
pnpm test           # Run tests with mocked network requests
pnpm build          # Build and validate the Chromium bundle
pnpm dev:firefox    # Watch the Firefox build
pnpm build:firefox  # Build and validate the Firefox bundle
```

`pnpm dev` writes to `dist/`; `pnpm dev:firefox` writes to `dist-firefox/`. Reload the extension after changes. Site adapters live in `src/images/adapters/`, separate from downloads, Immich API calls, and popup code.

Tests cover X metadata matching and size fallbacks, image formats and filenames, uploads and duplicate responses, album/source failures, localization, and save feedback.

## Scope

- X / Twitter and Pixiv use dedicated adapters. Other websites use generic image extraction.
- Saves individual images. Videos, batch downloads, SVG, `blob:`, `data:`, local files, CSS backgrounds, and `<picture>` sources are not supported.
- Saves run in order. The queue and history survive closing source tabs, browser restarts, and extension reloads. Interrupted tasks restart from the beginning rather than resuming partial bytes; expired source URLs produce a failure that can be retried. Closing a page before confirming an album does not save it.

## Acknowledgments and license

Inspired by [Immich Web Clipper](https://github.com/paradoxally/immich-web-clipper); independently implemented, not a fork. X media format selection and size fallbacks follow the approach in [gallery-dl](https://github.com/mikf/gallery-dl/blob/master/gallery_dl/extractor/twitter.py), with anonymous embed metadata obtained through the protocol also used by [react-tweet](https://github.com/vercel/react-tweet/blob/main/packages/react-tweet/src/api/fetch-tweet.ts).

Code is licensed under [MIT](LICENSE). The official Immich logo retains its upstream license; see [third-party notices](public/THIRD_PARTY_NOTICES.md). This extension is not affiliated with or endorsed by Immich.
