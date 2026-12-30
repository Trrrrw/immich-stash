import { t } from './i18n';
import { downloadImage, imageCandidates, type ImageSelection } from './images';
import { Immich } from './immich';
import { errorMessage, type Settings } from './settings';

export interface Feedback {
  state: 'working' | 'success' | 'duplicate' | 'warning' | 'error';
  message: string;
  albumAdded?: boolean;
}

export interface AlbumChoice {
  id: string;
  settings: Settings;
  selection: ImageSelection;
  target?: { tabId: number; documentId?: string };
}

export async function saveSelection(
  settings: Settings,
  selection: ImageSelection,
  progress?: (state: 'uploading') => Promise<void>,
): Promise<Feedback> {
  const image = await downloadImage(await imageCandidates(selection));
  await progress?.('uploading');
  const client = new Immich(settings);
  const asset = await client.upload(image.file);
  const warnings: string[] = [];
  let addedToAlbum = false;
  if (asset.status === 'created' && settings.saveSource) {
    try {
      await client.saveSource(asset.id, selection.pageUrl);
    } catch (error) {
      warnings.push(t('sourceFailed', errorMessage(error)));
    }
  }
  if (settings.albumId) {
    try {
      await client.addToAlbum(settings.albumId, asset.id);
      addedToAlbum = true;
    } catch (error) {
      warnings.push(t('albumFailed', errorMessage(error)));
    }
  }
  const quality = {
    'pixiv-orig': t('qualityPixivOrig'),
    'x-orig': t('qualityOrig'),
    'x-fallback': t('qualityXFallback'),
    candidate: t('qualityCandidate'),
    page: t('qualityPage'),
  }[image.quality];
  const saved = asset.status === 'duplicate' ? t('duplicate') : t('uploaded');
  return {
    state: warnings.length
      ? 'warning'
      : asset.status === 'duplicate'
        ? 'duplicate'
        : 'success',
    message: `${saved} · ${quality}${addedToAlbum ? ` · ${t('inAlbum')}` : ''}${warnings.length ? `\n${warnings.join('\n')}` : ''}`,
    albumAdded: addedToAlbum,
  };
}
