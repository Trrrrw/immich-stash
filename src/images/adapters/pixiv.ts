/** Pixiv's pages endpoint preserves the original format and selected multi-page index. */
export async function pixivCandidates(src: URL, fetcher: typeof fetch) {
  if (src.hostname !== 'i.pximg.net') return [];
  const match = src.pathname.match(/\/(\d+)_p(\d+)(?:_[^/.]+)?\.[a-z]+$/i);
  if (!match || src.pathname.includes('/img-original/')) return [];
  try {
    const response = await fetcher(`https://www.pixiv.net/ajax/illust/${match[1]}/pages`, {
      credentials: 'include',
    });
    if (!response.ok) return [];
    const data = await response.json();
    const original = data.error ? undefined : data.body?.[Number(match[2])]?.urls?.original;
    if (typeof original !== 'string' || !URL.canParse(original)) return [];
    const url = new URL(original);
    if (url.protocol !== 'https:' || url.hostname !== 'i.pximg.net') return [];
    return [{ url: url.href, quality: 'pixiv-orig' as const }];
  } catch {
    return [];
  }
}

// Match only this extension's fetches; browsing Pixiv itself is unaffected.
export async function preparePixivDownload(): Promise<void> {
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: [1],
    addRules: [{
      id: 1,
      priority: 1,
      action: {
        type: chrome.declarativeNetRequest.RuleActionType.MODIFY_HEADERS,
        requestHeaders: [{ header: 'Referer', operation: chrome.declarativeNetRequest.HeaderOperation.SET, value: 'https://www.pixiv.net/' }],
      },
      condition: {
        urlFilter: '|https://i.pximg.net/',
        initiatorDomains: [chrome.runtime.id],
        resourceTypes: [chrome.declarativeNetRequest.ResourceType.XMLHTTPREQUEST],
      },
    }],
  });
}
