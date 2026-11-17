import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
const directory = process.argv[2] || 'dist';
const firefox = directory === 'dist-firefox';
const manifest = JSON.parse(await readFile(`${directory}/manifest.json`, 'utf8'));
assert.equal(manifest.manifest_version, 3);
assert.equal(manifest.background.type, 'module');
if (firefox) {
  assert.deepEqual(manifest.background.scripts, ['background.js']);
  assert.ok(!manifest.background.service_worker);
  assert.ok(manifest.browser_specific_settings.gecko.id);
  assert.equal(manifest.browser_specific_settings.gecko.strict_min_version, '153.0');
} else assert.equal(manifest.background.service_worker, 'background.js');
assert.deepEqual(manifest.host_permissions, ['http://*/*', 'https://*/*']);
assert.ok(!manifest.optional_host_permissions?.length);
assert.ok(!manifest.content_scripts?.length);
for (const file of [
  ...(manifest.background.scripts || [manifest.background.service_worker]),
  manifest.action.default_popup,
  ...Object.values(manifest.icons),
])
  await access(`${directory}/${file}`);
for (const page of [manifest.action.default_popup]) {
  const html = await readFile(`${directory}/${page}`, 'utf8');
  for (const [, file] of html.matchAll(/<(?:script|link|img)\b[^>]*\b(?:src|href)="([^"#]+)"/g)) {
    assert.ok(
      !/^https?:/.test(file),
      'Extension UI must not load remote assets',
    );
    await access(`${directory}/${file.replace(/^\//, '')}`);
  }
}
console.log('Manifest V3 and referenced build assets verified.');

const catalogs = await Promise.all(
  ['en', 'zh_CN'].map(async (locale) =>
    JSON.parse(await readFile(`${directory}/_locales/${locale}/messages.json`, 'utf8')),
  ),
);
assert.equal(manifest.default_locale, 'en');
assert.deepEqual(
  Object.keys(catalogs[0]).sort(),
  Object.keys(catalogs[1]).sort(),
);
for (const [, key] of JSON.stringify(manifest).matchAll(
  /__MSG_([A-Za-z0-9_]+)__/g,
))
  assert.ok(catalogs[0][key], `Missing manifest translation: ${key}`);
console.log('English and Chinese extension catalogs verified.');
