import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, copyFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';

// External navigation is permitted; executable/UI resources must stay bundled.
test('bundle verifier allows repository links but rejects remote UI assets and missing local assets', async () => {
  const root = await mkdtemp(join(tmpdir(), 'immich-build-check-'));
  const manifest = JSON.parse(await readFile(new URL('../public/manifest.json', import.meta.url), 'utf8'));
  try {
    for (const file of ['manifest.json', manifest.background.service_worker, ...Object.values(manifest.icons)]) {
      const path = join(root, 'dist', file as string);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, file === 'manifest.json' ? JSON.stringify(manifest) : '');
    }
    for (const locale of ['en', 'zh_CN']) {
      const destination = join(root, 'dist', '_locales', locale, 'messages.json');
      await mkdir(dirname(destination), { recursive: true });
      await copyFile(new URL(`../public/_locales/${locale}/messages.json`, import.meta.url), destination);
    }
    const check = () => spawnSync(process.execPath, [new URL('../scripts/check-build.mjs', import.meta.url).pathname], { cwd: root, encoding: 'utf8' });
    const page = join(root, 'dist', manifest.action.default_popup);
    await writeFile(page, '<a href="https://github.com/Trrrrw/immich-stash">GitHub</a>');
    assert.equal(check().status, 0);
    await writeFile(page, '<script src="https://example.com/remote.js"></script>');
    assert.notEqual(check().status, 0);
    await writeFile(page, '<img src="missing.png">');
    assert.notEqual(check().status, 0);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
