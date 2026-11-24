import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractChangelogSection,
  formatGithubReleaseBody,
  parseTag,
  validateVersions,
} from '../scripts/release-meta.mjs';

test('parseTag distinguishes stable and prerelease tags', () => {
  assert.deepEqual(parseTag('v0.2.0'), {
    tag: 'v0.2.0',
    version: '0.2.0',
    baseVersion: '0.2.0',
    prerelease: false,
  });
  assert.deepEqual(parseTag('v0.2.0-beta.1'), {
    tag: 'v0.2.0-beta.1',
    version: '0.2.0-beta.1',
    baseVersion: '0.2.0',
    prerelease: true,
  });
  assert.throws(() => parseTag('0.2.0'), /Invalid release tag/);
});

test('validateVersions enforces manifest and package alignment', () => {
  assert.equal(
    validateVersions({ packageVersion: '0.2.0', manifestVersion: '0.2.0', tag: 'v0.2.0' }).prerelease,
    false,
  );
  assert.equal(
    validateVersions({ packageVersion: '0.2.0', manifestVersion: '0.2.0', tag: 'v0.2.0-rc.1' }).prerelease,
    true,
  );
  assert.equal(
    validateVersions({ packageVersion: '0.2.0-rc.1', manifestVersion: '0.2.0', tag: 'v0.2.0-rc.1' }).prerelease,
    true,
  );
  assert.throws(
    () => validateVersions({ packageVersion: '0.1.0', manifestVersion: '0.2.0', tag: 'v0.2.0' }),
    /must match stable tag version/,
  );
  assert.throws(
    () => validateVersions({ packageVersion: '0.2.0', manifestVersion: '0.2.0-rc.1' }),
    /manifest\.json version must be X\.Y\.Z/,
  );
});

test('extractChangelogSection splits bilingual English and Chinese notes', () => {
  const sample = `# Changelog

## [Unreleased]

### English
- Pending item

### 简体中文
- 待发布项

## [0.2.0] - 2026-11-24

### English
- Added Firefox support.
- Improved Pixiv downloads.

### 简体中文
- 新增 Firefox 支持。
- 优化 Pixiv 原图下载。

## [0.1.0] - 2026-11-17

### English
- Initial release.

### 简体中文
- 首个版本。
`;

  const entry = extractChangelogSection(sample, '0.2.0');
  assert.ok(entry);
  assert.equal(entry.locales['en-US'], '- Added Firefox support.\n- Improved Pixiv downloads.');
  assert.equal(entry.locales['zh-CN'], '- 新增 Firefox 支持。\n- 优化 Pixiv 原图下载。');
  assert.match(formatGithubReleaseBody(entry), /### English[\s\S]*### 简体中文/);
  assert.equal(extractChangelogSection(sample, '9.9.9'), null);
});
