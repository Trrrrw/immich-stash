/** Normalize the two public CDN URL forms without guessing the image's format. */
function mediaUrl(input: string): URL | undefined {
  if (!URL.canParse(input)) return;
  const url = new URL(input);
  if (
    url.origin !== 'https://pbs.twimg.com' &&
    url.origin !== 'http://pbs.twimg.com'
  )
    return;
  const match = url.pathname.match(
    /^\/media\/([\w-]+)(?:\.(jpe?g|png|webp|gif)(?::[\w]+)?)?$/i,
  );
  const format = match?.[2] || url.searchParams.get('format');
  if (!match || !format) return;
  return new URL(
    `https://pbs.twimg.com/media/${match[1]}?format=${encodeURIComponent(format)}`,
  );
}

function findMedia(data: unknown, selected: URL): URL | undefined {
  if (!data || typeof data !== 'object') return;
  const tweet = data as { mediaDetails?: unknown; quoted_tweet?: unknown };
  if (Array.isArray(tweet.mediaDetails)) {
    for (const media of tweet.mediaDetails) {
      if (media?.type !== 'photo' || typeof media.media_url_https !== 'string')
        continue;
      const url = mediaUrl(media.media_url_https);
      if (url?.pathname === selected.pathname) return url;
    }
  }
  return tweet.quoted_tweet
    ? findMedia(tweet.quoted_tweet, selected)
    : undefined;
}

export async function xCandidates(
  srcUrl: string,
  pageUrl: string,
  fetcher: typeof fetch,
) {
  let media = mediaUrl(srcUrl);
  if (!media) return [];
  const page = URL.canParse(pageUrl) ? new URL(pageUrl) : undefined;
  const tweetId =
    page && /^(?:(?:www|mobile)\.)?(?:x|twitter)\.com$/.test(page.hostname)
      ? page.pathname.match(
          /^\/(?:[^/]+\/status|i\/web\/status)\/(\d+)(?:\/|$)/,
        )?.[1]
      : undefined;
  if (tweetId) {
    try {
      const endpoint = new URL(
        'https://cdn.syndication.twimg.com/tweet-result',
      );
      endpoint.searchParams.set('id', tweetId);
      endpoint.searchParams.set('lang', 'en');
      // Token used by X's anonymous embedded-tweet protocol (also used by react-tweet).
      endpoint.searchParams.set(
        'token',
        ((Number(tweetId) / 1e15) * Math.PI).toString(36).replace(/[0.]/g, ''),
      );
      const response = await fetcher(endpoint.href, { credentials: 'omit' });
      if (!response.ok) return [];
      media = findMedia(await response.json(), media);
      if (!media) return [];
    } catch {
      // Unavailable/private posts and endpoint changes retain the selected page image.
      return [];
    }
  }
  // Follow gallery-dl's size order; every fallback keeps the media metadata's format.
  return ['orig', '4096x4096', 'large', 'medium', 'small'].map((size) => {
    const url = new URL(media);
    url.searchParams.set('name', size);
    return {
      url: url.href,
      quality: size === 'orig' ? ('x-orig' as const) : ('x-fallback' as const),
    };
  });
}
