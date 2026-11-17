import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
const manifest = JSON.parse(await readFile('dist/manifest.json', 'utf8'));
assert.equal(manifest.manifest_version, 3);
assert.equal(manifest.background.type, 'module');
assert.deepEqual(manifest.host_permissions, ['http://*/*', 'https://*/*']);
assert.ok(!manifest.optional_host_permissions?.length);
assert.ok(!manifest.content_scripts?.length);
for (const file of [
  manifest.background.service_worker,
  manifest.action.default_popup,
  ...Object.values(manifest.icons),
])
  await access(`dist/${file}`);
for (const page of [manifest.action.default_popup]) {
  const html = await readFile(`dist/${page}`, 'utf8');
  for (const [, file] of html.matchAll(/<(?:script|link|img)\b[^>]*\b(?:src|href)="([^"#]+)"/g)) {
    assert.ok(
      !/^https?:/.test(file),
      'Extension UI must not load remote assets',
    );
    await access(`dist/${file.replace(/^\//, '')}`);
  }
}
console.log('Manifest V3 and referenced build assets verified.');

const catalogs = await Promise.all(
  ['en', 'zh_CN'].map(async (locale) =>
    JSON.parse(await readFile(`dist/_locales/${locale}/messages.json`, 'utf8')),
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
