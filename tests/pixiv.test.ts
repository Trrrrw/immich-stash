import { test } from 'node:test';
import assert from 'node:assert/strict';
import { imageCandidates } from '../src/images/index.ts';

test('Pixiv resolves the selected page number to the API original without guessing its format', async () => {
  const original = 'https://i.pximg.net/img-original/img/2026/01/01/00/00/00/123_p1.png';
  const candidates = await imageCandidates({
    srcUrl: 'https://i.pximg.net/c/600x1200_90/img-master/img/2026/01/01/00/00/00/123_p1_master1200.jpg',
    pageUrl: 'https://www.pixiv.net/artworks/123',
  }, async (url) => {
    assert.equal(String(url), 'https://www.pixiv.net/ajax/illust/123/pages');
    return Response.json({ error: false, body: [
      { urls: { original: 'https://i.pximg.net/123_p0.jpg' } },
      { urls: { original } },
    ] });
  });
  assert.equal(candidates[0].url, original);
  assert.equal(candidates[0].quality, 'pixiv-orig');
});
