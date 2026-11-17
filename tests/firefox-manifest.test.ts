import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firefoxManifest } from '../scripts/firefox-manifest.ts';
import chromium from '../public/manifest.json';

test('Firefox manifest uses an event page while preserving the Chromium source manifest', () => {
  const manifest = firefoxManifest();
  assert.deepEqual(manifest.background, { scripts: ['background.js'], type: 'module' });
  assert.equal('minimum_chrome_version' in manifest, false);
  assert.equal(manifest.browser_specific_settings.gecko.id, 'immich-stash@trrw.cn');
  assert.equal(manifest.browser_specific_settings.gecko.strict_min_version, '153.0');
  assert.equal(chromium.background.service_worker, 'background.js');
  assert.deepEqual(manifest.host_permissions, chromium.host_permissions);
});
