import { errorMessage, type Settings } from './settings';
import { t } from './i18n';

export interface Album {
  id: string;
  albumName: string;
}
export interface UploadResult {
  id: string;
  status: 'created' | 'duplicate';
}

export interface ServerInfo {
  version?: string;
  images?: number;
  videos?: number;
  usage?: number;
  quota?: number;
  errors: { version?: string; assets?: string; storage?: string };
}

export function normalizeServerUrl(input: string): string {
  const url = new URL(input.trim());
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error(t('invalidServerUrl'));
  }
  return url.href.replace(/\/+$/, '').replace(/\/api$/, '');
}

export class Immich {
  constructor(
    private config: Settings,
    private fetcher: typeof fetch = fetch,
  ) {}

  private async request(
    path: string,
    init: RequestInit = {},
  ): Promise<unknown> {
    const headers = new Headers(init.headers);
    headers.set('x-api-key', this.config.apiKey);
    const fetcher = this.fetcher;
    const response = await fetcher(`${this.config.serverUrl}/api${path}`, {
      ...init,
      headers,
      credentials: 'omit',
      redirect: 'error',
    });
    if (!response.ok) {
      const hint =
        response.status === 401
          ? t('invalidKey')
          : response.status === 403
            ? t('accessDenied')
            : t('requestFailed');
      throw new Error(t('apiError', [hint, String(response.status)]));
    }
    return response.json();
  }

  async connect(): Promise<Album[]> {
    const key = (await this.request('/api-keys/me')) as {
      permissions?: string[];
    } | null;
    if (
      !Array.isArray(key?.permissions) ||
      !key.permissions.every((p) => typeof p === 'string')
    )
      throw new Error(t('invalidKeyResponse'));
    const required = ['asset.upload', 'album.read'];
    if (this.config.albumId) required.push('albumAsset.create');
    if (this.config.saveSource) required.push('asset.update');
    const missing = required.filter(
      (p) => !key.permissions!.includes('all') && !key.permissions!.includes(p),
    );
    if (missing.length)
      throw new Error(t('missingPermissions', missing.join(', ')));
    const albums = await this.request('/albums');
    if (
      !Array.isArray(albums) ||
      !albums.every(
        (a) => typeof a?.id === 'string' && typeof a?.albumName === 'string',
      )
    )
      throw new Error(t('invalidAlbums'));
    return albums;
  }

  async serverInfo(): Promise<ServerInfo> {
    const [version, assets, storage] = await Promise.allSettled([
      this.request('/server/version').then((value) => {
        const data = value as { major: number; minor: number; patch: number };
        if (
          ![data?.major, data?.minor, data?.patch].every(
            (n) => Number.isInteger(n) && n >= 0,
          )
        )
          throw new Error(t('invalidResponse'));
        return `${data.major}.${data.minor}.${data.patch}`;
      }),
      this.request('/assets/statistics').then((value) => {
        const data = value as { images: number; videos: number };
        if (
          ![data?.images, data?.videos].every(
            (n) => Number.isInteger(n) && n >= 0,
          )
        )
          throw new Error(t('invalidResponse'));
        return { images: data.images, videos: data.videos };
      }),
      this.request('/users/me').then((value) => {
        const data = value as {
          quotaUsageInBytes: number | null;
          quotaSizeInBytes: number | null;
        };
        if (
          typeof data?.quotaUsageInBytes !== 'number' ||
          !Number.isFinite(data.quotaUsageInBytes) ||
          data.quotaUsageInBytes < 0
        )
          throw new Error(t('unavailable'));
        if (
          data.quotaSizeInBytes !== null &&
          (typeof data.quotaSizeInBytes !== 'number' ||
            !Number.isFinite(data.quotaSizeInBytes) ||
            data.quotaSizeInBytes < 0)
        )
          throw new Error(t('invalidResponse'));
        return {
          usage: data.quotaUsageInBytes,
          ...(data.quotaSizeInBytes === null
            ? {}
            : { quota: data.quotaSizeInBytes }),
        };
      }),
    ]);
    return {
      ...(version.status === 'fulfilled' ? { version: version.value } : {}),
      ...(assets.status === 'fulfilled' ? assets.value : {}),
      ...(storage.status === 'fulfilled' ? storage.value : {}),
      errors: {
        ...(version.status === 'rejected'
          ? { version: errorMessage(version.reason) }
          : {}),
        ...(assets.status === 'rejected'
          ? { assets: errorMessage(assets.reason) }
          : {}),
        ...(storage.status === 'rejected'
          ? { storage: errorMessage(storage.reason) }
          : {}),
      },
    };
  }

  async upload(file: File): Promise<UploadResult> {
    const checksum = new Uint8Array(
      await crypto.subtle.digest('SHA-1', await file.arrayBuffer()),
    );
    const body = new FormData();
    body.set('assetData', file, file.name);
    body.set('fileCreatedAt', new Date(file.lastModified).toISOString());
    body.set('fileModifiedAt', new Date(file.lastModified).toISOString());
    const result = (await this.request('/assets', {
      method: 'POST',
      body,
      headers: {
        'x-immich-checksum': Array.from(checksum, (b) =>
          b.toString(16).padStart(2, '0'),
        ).join(''),
      },
    })) as Partial<UploadResult>;
    if (
      typeof result?.id !== 'string' ||
      !['created', 'duplicate'].includes(result.status || '')
    )
      throw new Error(t('invalidUpload'));
    return result as UploadResult;
  }

  async addToAlbum(albumId: string, assetId: string): Promise<void> {
    const result = (await this.request(
      `/albums/${encodeURIComponent(albumId)}/assets`,
      {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ids: [assetId] }),
      },
    )) as { id: string; success: boolean; error?: string }[];
    if (!Array.isArray(result)) throw new Error(t('invalidAlbums'));
    const item = result.find((r) => r.id === assetId);
    if (!item || (item.success !== true && item.error !== 'duplicate'))
      throw new Error(t('addAlbumFailed', item?.error || t('invalidResponse')));
  }

  async saveSource(
    assetId: string,
    pageUrl: string,
  ): Promise<void> {
    await this.request(`/assets/${encodeURIComponent(assetId)}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        description: pageUrl,
      }),
    });
  }
}
