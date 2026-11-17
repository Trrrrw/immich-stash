import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Immich, normalizeServerUrl } from '../src/immich.ts';

const config = {
  serverUrl: 'https://immich.test',
  apiKey: 'secret',
  albumId: '',
  saveSource: true,
};
test('normalizes server base URLs without doubling /api', () => {
  assert.equal(
    normalizeServerUrl(' https://immich.test/photos/api/ '),
    'https://immich.test/photos',
  );
  assert.equal(normalizeServerUrl('http://nas:2283/'), 'http://nas:2283');
  assert.throws(() => normalizeServerUrl('https://user:pass@nas'), /地址/);
});

test('connection checks the API key permissions and fetches albums', async () => {
  const client = new Immich(config, async (url) =>
    Response.json(
      String(url).endsWith('/api-keys/me')
        ? {
            permissions: [
              'asset.upload',
              'album.read',
              'albumAsset.create',
              'asset.update',
            ],
          }
        : [{ id: 'a', albumName: 'Photos' }],
    ),
  );
  assert.deepEqual(await client.connect(), [{ id: 'a', albumName: 'Photos' }]);
  const denied = new Immich(config, async () =>
    Response.json({ permissions: ['album.read'] }),
  );
  await assert.rejects(denied.connect(), /asset.upload/);
});

test('uploads original multipart bytes with authentication and SHA1 duplicate hint', async () => {
  const client = new Immich(config, async (url, init) => {
    assert.equal(String(url), 'https://immich.test/api/assets');
    const headers = new Headers(init?.headers);
    assert.equal(headers.get('x-api-key'), 'secret');
    assert.match(headers.get('x-immich-checksum')!, /^[a-f0-9]{40}$/);
    assert.equal(headers.has('content-type'), false);
    const body = init!.body as FormData;
    const file = body.get('assetData') as File;
    assert.equal(file.name, 'a.webp');
    assert.equal(await file.text(), 'original bytes');
    assert.ok(body.get('fileCreatedAt'));
    return Response.json({ id: 'asset', status: 'created' }, { status: 201 });
  });
  assert.deepEqual(
    await client.upload(
      new File(['original bytes'], 'a.webp', { type: 'image/webp' }),
    ),
    { id: 'asset', status: 'created' },
  );
});

test('recognizes duplicate upload and album membership; partial failures remain errors', async () => {
  const client = new Immich(config, async (url) =>
    Response.json(
      String(url).endsWith('/assets') && String(url).includes('/albums/')
        ? [{ id: 'asset', success: false, error: 'duplicate' }]
        : { id: 'asset', status: 'duplicate' },
    ),
  );
  assert.equal(
    (await client.upload(new File(['x'], 'a.png'))).status,
    'duplicate',
  );
  await client.addToAlbum('album', 'asset');
  await assert.rejects(
    new Immich(config, async () =>
      Response.json([{ id: 'asset', success: false, error: 'no_permission' }]),
    ).addToAlbum('album', 'asset'),
    /no_permission/,
  );
  await assert.rejects(
    new Immich(config, async () => new Response('', { status: 401 })).upload(
      new File(['x'], 'a.png'),
    ),
    /401/,
  );
  await assert.rejects(
    new Immich(config, async () => Response.json({ status: 'created' })).upload(
      new File(['x'], 'a.png'),
    ),
    /响应/,
  );
});

test('fetch is invoked as a standalone Web API rather than an Immich method', async () => {
  const fetcher: typeof fetch = async function (this: unknown, url) {
    assert.equal(this, undefined);
    return Response.json(
      String(url).endsWith('/api-keys/me') ? { permissions: ['all'] } : [],
    );
  };
  await new Immich(config, fetcher).connect();
});

test('reads current server version, own image totals and own storage without admin endpoints', async () => {
  const client = new Immich(config, async (url) => {
    const path = new URL(String(url)).pathname;
    if (path === '/api/server/version')
      return Response.json({ major: 3, minor: 4, patch: 1 });
    if (path === '/api/assets/statistics')
      return Response.json({ images: 120, videos: 8, total: 128 });
    if (path === '/api/users/me')
      return Response.json({ quotaUsageInBytes: 2048, quotaSizeInBytes: 4096 });
    throw new Error(`Unexpected endpoint: ${path}`);
  });
  assert.deepEqual(await client.serverInfo(), {
    version: '3.4.1',
    images: 120,
    videos: 8,
    usage: 2048,
    quota: 4096,
    errors: {},
  });
});
test('optional statistics permission failures do not discard public version information', async () => {
  const client = new Immich(config, async (url) =>
    String(url).endsWith('/server/version')
      ? Response.json({ major: 3, minor: 4, patch: 1 })
      : new Response('', { status: 403 }),
  );
  const info = (await client.serverInfo()) as {
    version: string;
    images?: number;
    errors: Record<string, string>;
  };
  assert.equal(info.version, '3.4.1');
  assert.equal(info.images, undefined);
  assert.match(info.errors.assets, /403/);
  assert.match(info.errors.storage, /403/);
});
