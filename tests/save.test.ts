import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { saveSelection } from '../src/save.ts';
const settings = {
  serverUrl: 'https://immich.test',
  apiKey: 'key',
  albumId: 'album',
  saveSource: true,
};
const selection = {
  srcUrl: 'https://img.test/a.gif',
  pageUrl: 'https://page.test/post',
};

test('duplicate still joins album and never overwrites existing description', async () => {
  const paths: string[] = [];
  mock.method(globalThis, 'fetch', async (url: string, init?: RequestInit) => {
    paths.push(url);
    if (url.startsWith('https://img.test')) return new Response('GIF89a-data');
    assert.equal(new Headers(init?.headers).get('x-api-key'), 'key');
    return Response.json(
      url.includes('/albums/')
        ? [{ id: 'asset', success: true }]
        : { id: 'asset', status: 'duplicate' },
    );
  });
  try {
    const result = await saveSelection(settings, selection);
    assert.equal(result.state, 'duplicate');
    assert.match(result.message, /已存在/);
    assert.deepEqual(paths, [
      'https://img.test/a.gif',
      'https://immich.test/api/assets',
      'https://immich.test/api/albums/album/assets',
    ]);
    assert.equal(result.albumAdded, true);
  } finally {
    mock.restoreAll();
  }
});

test('source failure does not hide successful upload or prevent album addition', async () => {
  const paths: string[] = [];
  mock.method(globalThis, 'fetch', async (url: string) => {
    paths.push(url);
    if (url.startsWith('https://img.test')) return new Response('GIF89a-data');
    if (url.endsWith('/api/assets'))
      return Response.json({ id: 'asset', status: 'created' }, { status: 201 });
    if (url.includes('/albums/'))
      return Response.json([
        { id: 'asset', success: false, error: 'no_permission' },
      ]);
    return new Response('', { status: 403 });
  });
  try {
    const result = await saveSelection(settings, selection);
    assert.equal(result.state, 'warning');
    assert.match(result.message, /已上传/);
    assert.match(result.message, /来源/);
    assert.match(result.message, /相册/);
    assert.equal(paths.length, 4);
    assert.equal(result.albumAdded, false);
  } finally {
    mock.restoreAll();
  }
});

test('new asset description contains only the source page URL', async () => {
  let description: unknown;
  mock.method(globalThis, 'fetch', async (url: string, init?: RequestInit) => {
    if (url.startsWith('https://img.test')) return new Response('GIF89a-data');
    if (url.endsWith('/api/assets')) return Response.json({ id: 'asset', status: 'created' }, { status: 201 });
    assert.equal(url, 'https://immich.test/api/assets/asset');
    description = JSON.parse(String(init?.body));
    return Response.json({ id: 'asset' });
  });
  try {
    await saveSelection({ ...settings, albumId: '' }, selection);
    assert.deepEqual(description, { description: 'https://page.test/post' });
  } finally { mock.restoreAll(); }
});
