import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  downloadImage,
  imageFile,
  imageCandidates,
} from '../src/images/index.ts';

test('generic candidates preserve signed URLs; srcset is only a higher quality candidate', async () => {
  assert.deepEqual(
    await imageCandidates({
      srcUrl: 'https://img.test/s.jpg?signature=x',
      pageUrl: 'https://page.test',
      srcset: 'a.jpg 320w, /b.webp 1600w',
    }),
    [
      { url: 'https://page.test/b.webp', quality: 'candidate' },
      { url: 'https://img.test/s.jpg?signature=x', quality: 'page' },
    ],
  );
});

test('failed or non-image orig falls back and never claims orig success', async () => {
  const calls: string[] = [];
  const fetcher = async (url: string | URL | Request) => {
    calls.push(String(url));
    return String(url) !==
      'https://pbs.twimg.com/media/id?format=png&name=large'
      ? new Response('<html>no image</html>', {
          headers: { 'content-type': 'text/html' },
        })
      : new Response(new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1]), {
          headers: { 'content-type': 'image/png' },
        });
  };
  const result = await downloadImage(
    await imageCandidates({
      srcUrl: 'https://pbs.twimg.com/media/id?format=png&name=large',
      pageUrl: 'https://x.com/a',
    }),
    fetcher,
  );
  assert.equal(calls.length, 3);
  assert.notEqual(result.quality, 'x-orig');
  assert.equal(result.file.name, 'id.png');
  assert.deepEqual(
    new Uint8Array(await result.file.arrayBuffer()),
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1]),
  );
});

test('HTTP orig errors fall back; complete failure rejects', async () => {
  const candidates = await imageCandidates({
    srcUrl: 'https://pbs.twimg.com/media/id?format=jpg&name=large',
    pageUrl: '',
  });
  const result = await downloadImage(candidates, async (url) =>
    String(url) !== 'https://pbs.twimg.com/media/id?format=jpg&name=large'
      ? new Response('', { status: 404 })
      : new Response(new Uint8Array([255, 216, 255, 1]), {
          headers: { 'content-type': 'image/jpeg' },
        }),
  );
  assert.notEqual(result.quality, 'x-orig');
  await assert.rejects(
    downloadImage(candidates, async () => new Response('', { status: 403 })),
    /403/,
  );
});

test('file signature determines MIME and extension without transcoding', async () => {
  const file = await imageFile(
    new Response('GIF89a-data', {
      headers: {
        'content-type': 'image/jpeg',
        'content-disposition': 'attachment; filename="animation.jpg"',
      },
    }),
    'https://img.test/photo.jpg',
  );
  assert.equal(file.type, 'image/gif');
  assert.equal(file.name, 'animation.gif');
  assert.equal(await file.text(), 'GIF89a-data');
  await assert.rejects(
    imageFile(
      new Response('<html>error</html>', {
        headers: { 'content-type': 'image/jpeg' },
      }),
      'https://img.test/a.jpg',
    ),
    /图片/,
  );
});

test('a malformed optional srcset URL cannot break saving the selected image', async () => {
  assert.deepEqual(
    await imageCandidates({
      srcUrl: 'https://img.test/a.png',
      pageUrl: 'https://page.test/',
      srcset: 'http://[broken 2000w',
    }),
    [{ url: 'https://img.test/a.png', quality: 'page' }],
  );
});

const xSelection = {
  srcUrl: 'https://pbs.twimg.com/media/HW-oOJMboAApHya?format=webp&name=large',
  pageUrl: 'https://x.com/furisia_liyi/status/2121100853520281613/photo/1',
};
const tweet = {
  id_str: '2121100853520281613',
  mediaDetails: [
    { type: 'photo', media_url_https: 'https://pbs.twimg.com/media/other.png' },
    {
      type: 'photo',
      media_url_https: 'https://pbs.twimg.com/media/HW-oOJMboAApHya.jpg',
    },
  ],
};

test('X uses the selected media metadata format rather than guessing preview formats', async () => {
  const candidates = await imageCandidates(xSelection, async (input, init) => {
    const url = new URL(String(input));
    assert.equal(url.origin, 'https://cdn.syndication.twimg.com');
    assert.equal(url.pathname, '/tweet-result');
    assert.equal(url.searchParams.get('id'), '2121100853520281613');
    assert.equal(init?.credentials, 'omit');
    return Response.json(tweet);
  });
  assert.deepEqual(candidates, [
    {
      url: 'https://pbs.twimg.com/media/HW-oOJMboAApHya?format=jpg&name=orig',
      quality: 'x-orig',
    },
    {
      url: 'https://pbs.twimg.com/media/HW-oOJMboAApHya?format=jpg&name=4096x4096',
      quality: 'x-fallback',
    },
    {
      url: 'https://pbs.twimg.com/media/HW-oOJMboAApHya?format=jpg&name=large',
      quality: 'x-fallback',
    },
    {
      url: 'https://pbs.twimg.com/media/HW-oOJMboAApHya?format=jpg&name=medium',
      quality: 'x-fallback',
    },
    {
      url: 'https://pbs.twimg.com/media/HW-oOJMboAApHya?format=jpg&name=small',
      quality: 'x-fallback',
    },
    { url: xSelection.srcUrl, quality: 'page' },
  ]);
});

test('X orig failure tries 4096x4096 without switching the metadata format or claiming original', async () => {
  const candidates = await imageCandidates(xSelection, async () =>
    Response.json(tweet),
  );
  const calls: string[] = [];
  const bytes = new Uint8Array([255, 216, 255, 1, 2, 3]);
  const image = await downloadImage(candidates, async (input) => {
    const url = String(input);
    calls.push(url);
    return url.endsWith('name=4096x4096')
      ? new Response(bytes)
      : new Response('', { status: 404 });
  });
  assert.equal(image.quality, 'x-fallback');
  assert.equal(image.file.name, 'HW-oOJMboAApHya.jpg');
  assert.equal(image.file.type, 'image/jpeg');
  assert.deepEqual(new Uint8Array(await image.file.arrayBuffer()), bytes);
  assert.deepEqual(calls, [
    'https://pbs.twimg.com/media/HW-oOJMboAApHya?format=jpg&name=orig',
    'https://pbs.twimg.com/media/HW-oOJMboAApHya?format=jpg&name=4096x4096',
  ]);
});

test('X unavailable, malformed, unrelated or untrusted metadata preserves the selected page image', async () => {
  const responses = [
    () => new Response('', { status: 403 }),
    () => new Response('not json'),
    () => Response.json({}),
    () =>
      Response.json({
        mediaDetails: [
          {
            type: 'photo',
            media_url_https: 'https://pbs.twimg.com/media/other.jpg',
          },
        ],
      }),
    () =>
      Response.json({
        mediaDetails: [
          {
            type: 'photo',
            media_url_https:
              'https://pbs.twimg.com.evil.org/media/HW-oOJMboAApHya.jpg',
          },
        ],
      }),
    () => {
      throw new TypeError('network failure');
    },
  ];
  for (const response of responses) {
    assert.deepEqual(
      await imageCandidates(xSelection, async () => response()),
      [{ url: xSelection.srcUrl, quality: 'page' }],
    );
  }
});

test('X PNG and legacy URLs preserve the supplied format and support Twitter and quoted media', async () => {
  const candidates = await imageCandidates(
    {
      srcUrl: 'https://pbs.twimg.com/media/quoted.webp:large',
      pageUrl: 'https://twitter.com/author/status/123/photo/2',
    },
    async () =>
      Response.json({
        quoted_tweet: {
          mediaDetails: [
            {
              type: 'photo',
              media_url_https: 'https://pbs.twimg.com/media/quoted.png',
            },
          ],
        },
      }),
  );
  assert.equal(
    candidates[0].url,
    'https://pbs.twimg.com/media/quoted?format=png&name=orig',
  );
  const direct = await imageCandidates({
    srcUrl: 'https://pbs.twimg.com/media/abc.png:large',
    pageUrl: '',
  });
  assert.equal(
    direct[0].url,
    'https://pbs.twimg.com/media/abc?format=png&name=orig',
  );
});
