import { t } from '../i18n';
import { pixivCandidates, preparePixivDownload } from './adapters/pixiv';
import { xCandidates } from './adapters/x';

export interface ImageSelection {
  srcUrl: string;
  pageUrl: string;
  srcset?: string;
  baseUrl?: string;
  postUrl?: string;
}
export interface ImageCandidate {
  url: string;
  quality: 'pixiv-orig' | 'x-orig' | 'x-fallback' | 'candidate' | 'page';
}

export async function imageCandidates(
  input: ImageSelection,
  fetcher: typeof fetch = fetch,
): Promise<ImageCandidate[]> {
  const src = new URL(input.srcUrl);
  if (!['http:', 'https:'].includes(src.protocol))
    throw new Error(t('unsupportedUrl'));
  const candidates: ImageCandidate[] = await pixivCandidates(src, fetcher);
  candidates.push(...await xCandidates(
    src.href,
    input.postUrl || input.pageUrl,
    fetcher,
  ));
  if (
    !candidates.length &&
    input.srcset &&
    !(src.hostname === 'pbs.twimg.com' && src.pathname.startsWith('/media/'))
  ) {
    // Only explicit width/density descriptors; do not rewrite signed CDN URLs.
    const entries = [
      ...input.srcset.matchAll(
        /(?:^|,\s*)(\S+)\s+(\d+(?:\.\d+)?)(w|x)(?=\s*(?:,|$))/g,
      ),
    ];
    if (entries.length && entries.every((e) => e[3] === entries[0][3])) {
      const largest = entries.sort((a, b) => Number(b[2]) - Number(a[2]))[0];
      const base = input.baseUrl || input.pageUrl;
      if (URL.canParse(largest[1], base)) {
        const url = new URL(largest[1], base);
        if (['http:', 'https:'].includes(url.protocol))
          candidates.push({ url: url.href, quality: 'candidate' });
      }
    }
  }
  if (!candidates.some((c) => c.url === input.srcUrl))
    candidates.push({ url: input.srcUrl, quality: 'page' });
  return candidates;
}

export async function downloadImage(
  candidates: ImageCandidate[],
  fetcher: typeof fetch = fetch,
) {
  if (candidates.some((candidate) => new URL(candidate.url).hostname === 'i.pximg.net'))
    await preparePixivDownload();
  let failure: unknown = new Error(t('noDownload'));
  for (const candidate of candidates) {
    try {
      const response = await fetcher(candidate.url, {
        credentials: 'omit',
        redirect: 'follow',
      });
      if (!response.ok)
        throw new Error(t('downloadFailed', String(response.status)));
      const file = await imageFile(response, response.url || candidate.url);
      return {
        file,
        quality: candidate.quality,
        url: response.url || candidate.url,
      };
    } catch (error) {
      failure = error;
    }
  }
  throw failure;
}

const formats: Record<string, string> = {
  jpeg: 'jpg',
  png: 'png',
  gif: 'gif',
  webp: 'webp',
  avif: 'avif',
  heic: 'heic',
  heif: 'heif',
  tiff: 'tiff',
  bmp: 'bmp',
  jxl: 'jxl',
};

export async function imageFile(
  response: Response,
  url: string,
): Promise<File> {
  const blob = await response.blob();
  const bytes = new Uint8Array(await blob.slice(0, 40).arrayBuffer());
  const text = new TextDecoder('latin1').decode(bytes);
  let format: string | undefined;
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) format = 'jpeg';
  else if (bytes.slice(0, 8).join(',') === '137,80,78,71,13,10,26,10')
    format = 'png';
  else if (/^GIF8[79]a/.test(text)) format = 'gif';
  else if (text.startsWith('RIFF') && text.slice(8, 12) === 'WEBP')
    format = 'webp';
  else if (text.slice(4, 8) === 'ftyp') {
    const brands = text.slice(8);
    if (/avif|avis/.test(brands)) format = 'avif';
    else if (/heic|heix|hevc|hevx/.test(brands)) format = 'heic';
    else if (/mif1|msf1/.test(brands)) format = 'heif';
  } else if (/^(II\x2a\x00|MM\x00\x2a)/.test(text)) format = 'tiff';
  else if (text.startsWith('BM')) format = 'bmp';
  else if ((bytes[0] === 255 && bytes[1] === 10) || text.slice(4, 8) === 'JXL ')
    format = 'jxl';
  if (!format) throw new Error(t('invalidImage'));

  const disposition = response.headers.get('content-disposition') || '';
  const encodedName = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  let name =
    encodedName ||
    disposition.match(/filename="([^"]+)"/i)?.[1] ||
    new URL(url).pathname.split('/').pop() ||
    'image';
  try {
    name = decodeURIComponent(name);
  } catch {
    /* Keep literal names with invalid URL escapes. */
  }
  name =
    name
      .replace(/[\x00-\x1f\x7f<>:"/\\|?*]/g, '_')
      .replace(/\.(?:jpe?g|png|gif|webp|avif|heic|heif|tiff?|bmp|jxl)$/i, '')
      .slice(0, 160) || 'image';
  const modified = Date.parse(response.headers.get('last-modified') || '');
  return new File([blob], `${name}.${formats[format]}`, {
    type: `image/${format}`,
    lastModified: Number.isNaN(modified) ? Date.now() : modified,
  });
}
