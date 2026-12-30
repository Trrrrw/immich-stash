import { TaskQueue, isPending, type SaveTask } from './queue';
import { t } from './i18n';
import { renderSaveToast, type ToastMessage } from './toast';
import { renderAlbumPicker } from './album-picker';
import { Immich } from './immich';
import type { ImageSelection } from './images';
import { saveSelection, type AlbumChoice } from './save';
import {
  askAlbumId,
  errorMessage,
  getSettings,
  getTaskRetentionHours,
  type Settings,
} from './settings';

type Theme = 'system' | 'light' | 'dark';

const menuId = 'save-to-immich';
const queueAlarm = 'save-queue';
const cleanupAlarm = 'task-history-cleanup';
let albumUsageWrites: Promise<void> = Promise.resolve();
function incrementAlbumUsage(serverUrl: string, albumId: string): Promise<void> {
  albumUsageWrites = albumUsageWrites.then(async () => {
    const { albumUsage = {} } =
      await chrome.storage.local.get<{ albumUsage?: Record<string, number> }>(
        'albumUsage',
      );
    const key = `${serverUrl}|${albumId}`;
    const current = albumUsage[key] ?? 0;
    await chrome.storage.local.set({
      albumUsage: {
        ...albumUsage,
        [key]: current + 1,
      },
    });
  }).catch((error) => {
    console.warn('Failed to update album usage:', error);
  });
  return albumUsageWrites;
}

const queue = new TaskQueue({
  read: async () => (await chrome.storage.local.get<{ saveTasks?: SaveTask[] }>('saveTasks')).saveTasks || [],
  write: async (saveTasks) => { await chrome.storage.local.set({ saveTasks }); },
}, async (task, progress) => {
  const settings = await getSettings();
  if (settings.serverUrl !== task.settings.serverUrl || !settings.apiKey)
    throw new Error(t('taskServerChanged'));
  const result = await saveSelection(
    { ...task.settings, apiKey: settings.apiKey },
    task.selection,
    progress,
  );
  if (result.albumAdded && task.settings.albumId) {
    await incrementAlbumUsage(
      task.settings.serverUrl,
      task.settings.albumId,
    );
  }
  return result;
});
async function cleanHistory(): Promise<void> {
  await queue.prune((await getTaskRetentionHours()) * 60 * 60 * 1000);
}
void chrome.alarms.create(cleanupAlarm, { periodInMinutes: 1 });
void cleanHistory().catch(console.error);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.taskRetentionHours) void cleanHistory().catch(console.error);
});
let draining: Promise<void> | undefined;
function drainQueue(): Promise<void> {
  return draining ??= (async () => {
    await chrome.alarms.create(queueAlarm, { periodInMinutes: 0.5 });
    try { await queue.drain(); }
    finally { await chrome.alarms.clear(queueAlarm); }
  })().then(async () => {
    draining = undefined;
    // A task may arrive while the previous drain is clearing its alarm.
    const { saveTasks = [] } = await chrome.storage.local.get<{ saveTasks?: SaveTask[] }>('saveTasks');
    if (saveTasks.some(isPending)) await drainQueue();
  }, error => {
    draining = undefined;
    throw error;
  });
}
async function enqueue(job: Pick<AlbumChoice, 'settings' | 'selection' | 'target'>): Promise<void> {
  const { apiKey: _apiKey, ...settings } = job.settings;
  await queue.add({ settings, selection: job.selection });
  // Acceptance feedback belongs to the source page; work/results belong to the list.
  await feedback({ state: 'success', message: t('toastQueued') }, job.target);
  void drainQueue().catch((error) => console.error('Save queue:', errorMessage(error)));
}
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === queueAlarm) void drainQueue().catch(console.error);
  if (alarm.name === cleanupAlarm) void cleanHistory().catch(console.error);
});
void drainQueue().catch(console.error);

// Chromium can additionally restrict local storage to extension pages.
void chrome.storage.local.setAccessLevel?.({ accessLevel: 'TRUSTED_CONTEXTS' });
function createMenu(): void {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: menuId,
      title: t('saveToImmich'),
      contexts: ['image'],
    });
  });
}
chrome.runtime.onInstalled.addListener(() => {
  createMenu();
  // Clear toolbar feedback left by older builds; new saves only use the page toast.
  void chrome.action.setBadgeText({ text: '' });
  void chrome.action.setTitle({ title: 'Immich Stash' });
});
chrome.runtime.onStartup.addListener(createMenu);

interface ToastTarget {
  tabId: number;
  documentId?: string;
}

const albumChoiceKey = (tabId: number) => `albumChoice:${tabId}`;
const albumChoiceLocks = new Map<number, Promise<unknown>>();
function changeAlbumChoice<T>(tabId: number, operation: () => Promise<T>): Promise<T> {
  const previous = albumChoiceLocks.get(tabId) ?? Promise.resolve();
  const result = previous.then(operation);
  const settled = result.catch(() => {});
  albumChoiceLocks.set(tabId, settled);
  void settled.finally(() => {
    if (albumChoiceLocks.get(tabId) === settled) albumChoiceLocks.delete(tabId);
  });
  return result;
}

let siteAlbumWrites: Promise<unknown> = Promise.resolve();
function siteAlbumKey(serverUrl: string, pageUrl: string): string | undefined {
  if (!URL.canParse(pageUrl)) return undefined;
  const { hostname } = new URL(pageUrl);
  return hostname ? `${serverUrl}|${hostname}` : undefined;
}
function rememberSiteAlbum(serverUrl: string, pageUrl: string, albumId: string): Promise<void> {
  const key = siteAlbumKey(serverUrl, pageUrl);
  if (!key) return Promise.resolve();
  const next = siteAlbumWrites.then(async () => {
    const { siteAlbums = {} } = await chrome.storage.local.get<{
      siteAlbums?: Record<string, string>;
    }>('siteAlbums');
    siteAlbums[key] = albumId;
    await chrome.storage.local.set({ siteAlbums });
  });
  siteAlbumWrites = next.catch(() => {});
  return next;
}

chrome.tabs.onRemoved.addListener((tabId) => {
  void changeAlbumChoice(tabId, () =>
    chrome.storage.session.remove(albumChoiceKey(tabId)),
  ).catch(console.error);
});

async function getStoredTheme(): Promise<Theme> {
  const { theme } = await chrome.storage.local.get<{ theme?: Theme }>('theme');
  return theme || 'system';
}

async function feedback(result: ToastMessage, target?: ToastTarget): Promise<void> {
  if (!target) return;
  try {
    const theme = result.theme ?? await getStoredTheme();
    const [injection] = await chrome.scripting.executeScript({
      target: target.documentId
        ? { tabId: target.tabId, documentIds: [target.documentId] }
        : { tabId: target.tabId, frameIds: [0] },
      func: renderSaveToast,
      args: [{ ...result, theme }],
    });
    target.documentId = injection.documentId;
  } catch (error) {
    // A missing source page must not prevent an accepted task from running.
    console.warn('Could not display in-page save status:', errorMessage(error));
  }
}

async function chooseAlbum(
  settings: Settings,
  selection: ImageSelection,
  target?: ToastTarget,
): Promise<void> {
  if (!target) throw new Error(t('openPickerFailed'));
  const [frame] = await chrome.scripting.executeScript({
    target: { tabId: target.tabId, frameIds: [0] },
    func: () => {},
  });
  target.documentId = frame.documentId;
  const choice: AlbumChoice = {
    id: crypto.randomUUID(),
    settings,
    selection,
    target,
  };
  const key = albumChoiceKey(target.tabId);
  const { theme, selectedAlbumId } = await changeAlbumChoice(target.tabId, async () => {
    const { theme: storedTheme, siteAlbums = {} } = await chrome.storage.local.get<{
      siteAlbums?: Record<string, string>;
      theme?: Theme;
    }>(['theme', 'siteAlbums']);
    await chrome.storage.session.set({ [key]: choice });
    const siteKey = siteAlbumKey(settings.serverUrl, selection.pageUrl);
    return {
      theme: storedTheme || 'system',
      selectedAlbumId: (siteKey ? siteAlbums[siteKey] : '') || '',
    };
  });
  try {
    await chrome.scripting.executeScript({
      target: { tabId: target.tabId, documentIds: [target.documentId!] },
      func: renderAlbumPicker,
      args: [
        {
          requestId: choice.id,
          selectedAlbumId,
          theme,
          labels: {
            title: t('chooseAlbum'),
            search: t('searchAlbums'),
            library: t('libraryOnly'),
            save: t('saveImage'),
            cancel: t('cancel'),
            loading: t('loadingAlbums'),
            empty: t('noMatchingAlbums'),
          },
        },
      ],
    });
  } catch (error) {
    await changeAlbumChoice(target.tabId, async () => {
      const { [key]: current } = await chrome.storage.session.get<
        Record<string, AlbumChoice | undefined>
      >(key);
      if (current?.id === choice.id) await chrome.storage.session.remove(key);
    });
    throw error;
  }
}

async function run(selection: ImageSelection, tabId?: number, documentId?: string): Promise<void> {
  const target: ToastTarget | undefined =
    tabId === undefined ? undefined : { tabId, documentId };
  try {
    const settings = await getSettings();
    if (!settings.serverUrl || !settings.apiKey)
      throw new Error(t('configureFirst'));
    if (settings.albumId === askAlbumId)
      await chooseAlbum(settings, selection, target);
    else await enqueue({ settings, selection, target });
  } catch (error) {
    await feedback({ state: 'error', message: errorMessage(error) }, target);
  }
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (['retrySaveTask', 'clearSaveTasks'].includes(message?.type)) {
    if (sender.url !== chrome.runtime.getURL('popup.html')) return;
    void (async () => {
      if (message.type === 'retrySaveTask') {
        if (typeof message.id !== 'string') throw new Error(t('invalidResponse'));
        await queue.retry(message.id);
        void drainQueue().catch(console.error);
      } else await queue.clearCompleted();
      respond({ ok: true });
    })().catch(error => respond({ ok: false, error: errorMessage(error) }));
    return true;
  }
  if (
    !['getAlbumChoices', 'cancelAlbumChoice', 'saveToAlbum'].includes(
      message?.type,
    ) ||
    typeof message.requestId !== 'string'
  )
    return;
  if (
    message.type === 'saveToAlbum' &&
    (typeof message.albumId !== 'string' || message.albumId === askAlbumId)
  )
    return;
  void (async () => {
    const tabId = sender.tab?.id;
    if (tabId === undefined) throw new Error(t('choiceExpired'));
    const key = albumChoiceKey(tabId);
    const choice = await changeAlbumChoice(tabId, async () => {
      const { [key]: current } = await chrome.storage.session.get<
        Record<string, AlbumChoice | undefined>
      >(key);
      if (
        !current?.target ||
        current.id !== message.requestId ||
        sender.documentId !== current.target.documentId
      ) throw new Error(t('choiceExpired'));

      if (message.type !== 'getAlbumChoices') await chrome.storage.session.remove(key);
      return current;
    });
    if (message.type === 'getAlbumChoices') {
      const albums = await new Immich(choice.settings).connect();
      const { albumUsage = {} } =
        await chrome.storage.local.get<{ albumUsage?: Record<string, number> }>(
          'albumUsage',
        );
      const serverPrefix = `${choice.settings.serverUrl}|`;
      const sortedAlbums = [...albums].sort(
        (a, b) =>
          (albumUsage[`${serverPrefix}${b.id}`] ?? 0) -
            (albumUsage[`${serverPrefix}${a.id}`] ?? 0) ||
          a.albumName.localeCompare(b.albumName),
      );
      respond({ ok: true, albums: sortedAlbums });
    } else if (message.type === 'saveToAlbum') {
      await rememberSiteAlbum(choice.settings.serverUrl, choice.selection.pageUrl, message.albumId);
      await enqueue({
        ...choice,
        settings: { ...choice.settings, albumId: message.albumId },
      });
      respond({ ok: true });
    } else respond({ ok: true });
  })().catch((error) => respond({ ok: false, error: errorMessage(error) }));
  return true;
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== menuId || !info.srcUrl) return;
  void (async () => {
    const selection: ImageSelection = {
      srcUrl: info.srcUrl!,
      pageUrl: info.frameUrl || info.pageUrl || tab?.url || '',
    };
    let documentId: string | undefined;
    if (tab?.id !== undefined) {
      try {
        const [injection] = await chrome.scripting.executeScript({
          target: { tabId: tab.id, frameIds: [info.frameId ?? 0] },
          args: [info.srcUrl!],
          func: (srcUrl: string) => {
            const matches = [...document.images].filter(
              (img) => img.currentSrc === srcUrl || img.src === srcUrl,
            );
            // Ambiguous repeated images retain the exact context-menu URL.
            return matches.length === 1
              ? {
                  srcset: matches[0].srcset,
                  baseUrl: document.baseURI,
                  postUrl: matches[0].closest<HTMLAnchorElement>(
                    'a[href*="/status/"]',
                  )?.href,
                }
              : undefined;
          },
        });
        documentId = injection?.documentId;
        Object.assign(selection, injection?.result);
      } catch {
        /* Restricted documents/frames still provide the context-menu image URL. */
      }
    }
    await run(selection, tab?.id, documentId);
  })().catch((error) =>
    feedback({ state: 'error', message: errorMessage(error) }),
  );
});
