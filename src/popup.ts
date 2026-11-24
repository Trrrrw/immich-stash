import { t, type MessageKey } from './i18n';
import {
  Immich,
  normalizeServerUrl,
  type Album,
  type ServerInfo,
} from './immich';
import {
  askAlbumId,
  errorMessage,
  getSettings,
  getTaskRetentionHours,
  type Settings,
} from './settings';
import { isPending, type SaveTask } from './queue';
import { renderTaskList } from './task-list';

document.documentElement.lang = chrome.i18n.getUILanguage();
for (const element of document.querySelectorAll<HTMLElement>('[data-i18n]'))
  element.textContent = t(element.dataset.i18n as MessageKey);
for (const [data, attribute] of [
  ['i18nAria', 'aria-label'],
  ['i18nTitle', 'title'],
  ['i18nPlaceholder', 'placeholder'],
]) {
  for (const element of document.querySelectorAll<HTMLElement>('*')) {
    const key = element.dataset[data];
    if (key) element.setAttribute(attribute, t(key as MessageKey));
  }
}
document.querySelector<HTMLElement>('#app-version')!.textContent =
  `v${chrome.runtime.getManifest().version}`;

type Theme = 'system' | 'light' | 'dark';
type View = 'setup' | 'home' | 'settings' | 'tasks';
interface SetupDraft {
  serverUrl: string;
  apiKey: string;
}

const theme = document.querySelector<HTMLButtonElement>('#theme')!;
const themes: Theme[] = ['system', 'light', 'dark'];
const themeNames = {
  system: t('themeSystem'),
  light: t('themeLight'),
  dark: t('themeDark'),
};
let selectedTheme: Theme = 'system';
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');

const form = document.querySelector<HTMLFormElement>('#settings')!;
const home = document.querySelector<HTMLElement>('#home')!;
const activity = document.querySelector<HTMLElement>('#activity')!;
const back = document.querySelector<HTMLButtonElement>('#back')!;
const openSettings = document.querySelector<HTMLButtonElement>('#open-settings')!;
const openDestination = document.querySelector<HTMLButtonElement>('#open-destination')!;
const openTasks = document.querySelector<HTMLButtonElement>('#open-tasks')!;
const clearTasks = document.querySelector<HTMLButtonElement>('#clear-tasks')!;
const serverBanner = document.querySelector<HTMLAnchorElement>('#server-banner')!;
const serverHost = document.querySelector<HTMLElement>('#server-host')!;
const server = document.querySelector<HTMLInputElement>('#server')!;
const key = document.querySelector<HTMLInputElement>('#key')!;
const toggleKey = document.querySelector<HTMLButtonElement>('#toggle-key')!;
const album = document.querySelector<HTMLSelectElement>('#album')!;
const source = document.querySelector<HTMLInputElement>('#source')!;
const retention = document.querySelector<HTMLSelectElement>('#task-retention')!;
const connection = document.querySelector<HTMLElement>('#connection')!;
const serverStatus = document.querySelector<HTMLElement>('#server-status')!;
const status = document.querySelector<HTMLElement>('#form-status')!;
const save = document.querySelector<HTMLButtonElement>('#save')!;
const footer = document.querySelector<HTMLElement>('#footer')!;

let view: View = 'setup';
let savedSettings: Settings | undefined;
let albums: Album[] = [];
let connecting = false;
let settingsRevision = 0;
let pendingSave: Promise<void> = Promise.resolve();
let info: ServerInfo | undefined;
let refreshing = false;

function applyTheme(): void {
  document.documentElement.dataset.theme =
    selectedTheme === 'system'
      ? systemTheme.matches
        ? 'dark'
        : 'light'
      : selectedTheme;
  theme.dataset.mode = selectedTheme;
  const next = themes[(themes.indexOf(selectedTheme) + 1) % themes.length];
  theme.title = t('themeButton', [themeNames[selectedTheme], themeNames[next]]);
  theme.setAttribute('aria-label', theme.title);
}
applyTheme();
systemTheme.addEventListener('change', applyTheme);
theme.addEventListener('click', () => {
  selectedTheme = themes[(themes.indexOf(selectedTheme) + 1) % themes.length];
  applyTheme();
  void chrome.storage.local.set({ theme: selectedTheme }).catch(showError);
});

function setKeyVisible(visible: boolean): void {
  key.type = visible ? 'text' : 'password';
  toggleKey.dataset.visible = String(visible);
  const label = t(visible ? 'hideApiKey' : 'showApiKey');
  toggleKey.setAttribute('aria-label', label);
  toggleKey.title = label;
}
toggleKey.addEventListener('click', () => setKeyVisible(key.type === 'password'));

function setConnectionPill(text: string, tone: 'neutral' | 'success' | 'error' = 'neutral'): void {
  connection.textContent = text;
  connection.dataset.tone = tone;
}

function showError(error: unknown): void {
  status.textContent = errorMessage(error);
  status.dataset.state = 'error';
}

function clearStatus(): void {
  status.textContent = '';
  delete status.dataset.state;
}

function setView(next: View): void {
  view = next;
  document.documentElement.dataset.view = next;
  form.hidden = next !== 'settings' && next !== 'setup';
  activity.hidden = next !== 'tasks';
  home.hidden = next !== 'home';
  document.querySelector<HTMLElement>('#preferences')!.hidden = next !== 'settings';
  back.hidden = next !== 'settings' && next !== 'tasks';
  openSettings.hidden = next !== 'home';
  clearTasks.hidden = next !== 'tasks';
  connection.hidden = next !== 'settings';
  theme.hidden = next !== 'home' && next !== 'setup';
  save.hidden = next !== 'setup';
  footer.hidden = next === 'tasks';
  document.querySelector<HTMLElement>('#header-title')!.textContent =
    next === 'settings' ? t('settings') : next === 'tasks' ? t('saveList') : 'Immich Stash';
  setKeyVisible(false);
  clearStatus();
  void renderActivity();
}

function showAlbums(selected: string): void {
  album.replaceChildren(
    new Option(t('libraryOnly'), ''),
    new Option(t('askEveryTime'), askAlbumId),
  );
  for (const item of [...albums].sort((a, b) =>
    a.albumName.localeCompare(b.albumName),
  ))
    album.add(new Option(item.albumName, item.id));
  if (
    selected &&
    selected !== askAlbumId &&
    !albums.some((a) => a.id === selected)
  )
    album.add(new Option(t('albumUnavailable'), selected));
  album.value = selected;
}

function fillSettings(settings: Settings): void {
  server.value = settings.serverUrl;
  key.value = settings.apiKey;
  source.checked = settings.saveSource;
  showAlbums(settings.albumId);
}

function setServerState(
  state: 'checking' | 'connected' | 'disconnected',
): void {
  serverStatus.dataset.state = state;
  const label = t(state === 'checking' ? 'checking' : state);
  serverStatus.setAttribute('aria-label', label);
  serverStatus.title = label;
}

function formatBytes(bytes: number): string {
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
  const index = Math.min(
    units.length - 1,
    Math.floor(Math.log(Math.max(bytes, 1)) / Math.log(1024)),
  );
  return `${new Intl.NumberFormat(chrome.i18n.getUILanguage(), { maximumFractionDigits: 1 }).format(bytes / 1024 ** index)} ${units[index]}`;
}

function renderHome(): void {
  const number = new Intl.NumberFormat(chrome.i18n.getUILanguage());
  if (savedSettings?.serverUrl) {
    serverBanner.href = savedSettings.serverUrl;
    try {
      serverHost.textContent = new URL(savedSettings.serverUrl).host;
    } catch {
      serverHost.textContent = savedSettings.serverUrl;
    }
  }
  const versionEl = document.querySelector<HTMLElement>('#server-version')!;
  versionEl.textContent = info?.version
    ? `v${info.version}`
    : info?.errors.version
      ? t('unavailable')
      : '';
  versionEl.title = info?.errors.version || '';

  document.querySelector<HTMLElement>('#photo-count')!.textContent =
    info?.images === undefined ? '—' : number.format(info.images);
  document.querySelector<HTMLElement>('#storage-used')!.textContent =
    info?.usage === undefined ? '—' : formatBytes(info.usage);
  document.querySelector<HTMLElement>('#album-count')!.textContent = info
    ? number.format(albums.length)
    : '—';

  document.querySelector<HTMLElement>('#photo-detail')!.textContent =
    info?.videos === undefined
      ? info?.errors.assets
        ? t('unavailable')
        : ''
      : t('videosDetail', number.format(info.videos));
  document.querySelector<HTMLElement>('#storage-detail')!.textContent =
    info?.quota === undefined
      ? info?.errors.storage
        ? t('unavailable')
        : ''
      : t('quotaDetail', formatBytes(info.quota));
  document.querySelector<HTMLElement>('#album-detail')!.textContent = '';

  for (const [id, error] of [
    ['photo-count', info?.errors.assets],
    ['storage-used', info?.errors.storage],
  ])
    document.getElementById(id!)!.title = error || '';

  const destinationLabel =
    savedSettings!.albumId === askAlbumId
      ? t('chooseAlbumOnSave')
      : savedSettings!.albumId
        ? albums.find((a) => a.id === savedSettings!.albumId)?.albumName ||
          t('albumUnavailable')
        : t('library');
  const destinationEl = document.querySelector<HTMLElement>('#destination')!;
  destinationEl.textContent = destinationLabel;
  destinationEl.title = destinationLabel;
}

async function refreshServer(): Promise<void> {
  if (!savedSettings || refreshing) return;
  const config = savedSettings;
  refreshing = true;
  setServerState('checking');
  try {
    const client = new Immich(config);
    const fetchedAlbums = await client.connect();
    const fetchedInfo = await client.serverInfo();
    if (savedSettings !== config) return;
    albums = fetchedAlbums;
    info = fetchedInfo;
    renderHome();
    showAlbums(album.value);
    if (view === 'home') clearStatus();
    setServerState('connected');
  } catch (error) {
    if (savedSettings !== config) return;
    info = undefined;
    renderHome();
    setServerState('disconnected');
    if (view === 'home') showError(error);
  } finally {
    refreshing = false;
  }
}

let activityRevision = 0;
async function taskAction(message: { type: string; id?: string }): Promise<void> {
  const result = await chrome.runtime.sendMessage(message);
  if (!result?.ok) throw new Error(result?.error || t('invalidResponse'));
}

async function renderActivity(): Promise<void> {
  const revision = ++activityRevision;
  const { saveTasks = [] } = await chrome.storage.local.get<{ saveTasks?: SaveTask[] }>('saveTasks');
  if (revision !== activityRevision) return;

  const pending = saveTasks.filter(isPending).length;
  const failed = saveTasks.filter((task) => task.state === 'error').length;
  const badge = document.querySelector<HTMLElement>('#queue-badge')!;
  if (pending > 0) {
    badge.textContent = t('queueActive', String(pending));
    badge.dataset.tone = 'active';
  } else if (failed > 0) {
    badge.textContent = t('queueFailed', String(failed));
    badge.dataset.tone = 'error';
  } else if (saveTasks.length > 0) {
    badge.textContent = t('recordsCount', String(saveTasks.length));
    badge.dataset.tone = 'idle';
  } else {
    badge.textContent = t('queueIdle');
    badge.dataset.tone = 'idle';
  }
  openTasks.setAttribute('aria-label', t('openSaveList', String(pending)));

  if (view !== 'tasks') return;
  renderTaskList(document.querySelector<HTMLElement>('#save-tasks')!, saveTasks, (id) => {
    void taskAction({ type: 'retrySaveTask', id }).catch((error) => {
      showError(error);
      void renderActivity();
    });
  });
  clearTasks.disabled = !saveTasks.some((task) => !isPending(task));
  document.querySelector<HTMLElement>('#task-summary')!.textContent = t('taskSummary', [
    String(pending),
    String(saveTasks.length),
  ]);
}

clearTasks.addEventListener('click', () => {
  void taskAction({ type: 'clearSaveTasks' }).catch(showError);
});

openTasks.addEventListener('click', () => setView('tasks'));

function enterSettings(focusAlbum = false): void {
  fillSettings(savedSettings!);
  setConnectionPill('');
  setView('settings');
  if (focusAlbum) album.focus();
}

openSettings.addEventListener('click', () => enterSettings(false));
openDestination.addEventListener('click', () => enterSettings(true));
back.addEventListener('click', () => setView('home'));

function readSettings(): Settings {
  return {
    serverUrl: normalizeServerUrl(server.value),
    apiKey: key.value.trim(),
    albumId: album.value,
    saveSource: source.checked,
  };
}

function saveSettings(config: Settings, revision: number): void {
  setConnectionPill(t('saving'));
  pendingSave = (async () => {
    await chrome.storage.local.set({ settings: config });
    if (revision !== settingsRevision) return;
    savedSettings = config;
    renderHome();
    setServerState('checking');
    setConnectionPill(t('autoSaved'), 'success');
  })();
  void pendingSave.catch((error) => {
    setConnectionPill(t('saveFailed'), 'error');
    showError(error);
  });
}

form.addEventListener('input', (event) => {
  clearStatus();
  if (view === 'setup') {
    void chrome.storage.local
      .set({
        setupDraft: {
          serverUrl: server.value,
          apiKey: key.value,
        } satisfies SetupDraft,
      })
      .catch(showError);
    return;
  }
  if (event.target !== server && event.target !== key) return;
  const revision = ++settingsRevision;
  let config: Settings;
  try {
    config = readSettings();
  } catch {
    setConnectionPill(t('completeAddress'), 'error');
    return;
  }
  if (!config.apiKey) {
    setConnectionPill(t('enterKey'), 'error');
    return;
  }
  saveSettings(config, revision);
});

form.addEventListener('change', (event) => {
  if (view !== 'settings') return;
  if (event.target === retention) {
    void chrome.storage.local
      .set({ taskRetentionHours: Number(retention.value) })
      .then(() => setConnectionPill(t('autoSaved'), 'success'))
      .catch(showError);
    return;
  }
  let config: Settings;
  try {
    config = readSettings();
  } catch {
    return;
  }
  if (!config.apiKey) return;
  if (event.target === album || event.target === source)
    saveSettings(config, ++settingsRevision);
  const revision = settingsRevision;
  void (async () => {
    await pendingSave;
    if (revision !== settingsRevision) return;
    const client = new Immich(config);
    const fetchedAlbums = await client.connect();
    const fetchedInfo = await client.serverInfo();
    if (revision !== settingsRevision) return;
    albums = fetchedAlbums;
    info = fetchedInfo;
    showAlbums(album.value);
    renderHome();
    setServerState('connected');
    setConnectionPill(t('autoSaved'), 'success');
  })().catch((error) => {
    if (revision !== settingsRevision) return;
    setServerState('disconnected');
    setConnectionPill(t('disconnected'), 'error');
    showError(error);
  });
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (connecting || view !== 'setup') return;
  let config: Settings;
  try {
    config = {
      serverUrl: normalizeServerUrl(server.value),
      apiKey: key.value.trim(),
      albumId: '',
      saveSource: false,
    };
  } catch (error) {
    showError(error);
    return;
  }
  if (!config.apiKey) {
    showError(new Error(t('enterKey')));
    return;
  }
  connecting = true;
  save.disabled = true;
  save.textContent = t('checking');
  back.disabled = true;
  form
    .querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select')
    .forEach((input) => {
      input.disabled = true;
    });
  clearStatus();
  void (async () => {
    const client = new Immich(config);
    const fetchedAlbums = await client.connect();
    const fetchedInfo = await client.serverInfo();
    await chrome.storage.local.set({ settings: config });
    await chrome.storage.local.remove('setupDraft');
    savedSettings = config;
    albums = fetchedAlbums;
    info = fetchedInfo;
    fillSettings(config);
    renderHome();
    setServerState('connected');
    setView('home');
  })()
    .catch((error) => {
      showError(error);
    })
    .finally(() => {
      connecting = false;
      save.disabled = false;
      save.textContent = t('connect');
      back.disabled = false;
      form
        .querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select')
        .forEach((input) => {
          input.disabled = false;
        });
    });
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !changes.saveTasks) return;
  void renderActivity();
  const before = (changes.saveTasks.oldValue || []) as SaveTask[];
  const after = (changes.saveTasks.newValue || []) as SaveTask[];
  if (
    view === 'home' &&
    after.some(
      (task) =>
        ['success', 'duplicate', 'warning'].includes(task.state) &&
        before.find((previous) => previous.id === task.id)?.state !== task.state,
    )
  )
    void refreshServer();
});

async function init(): Promise<void> {
  const [settings, retentionHours, { theme: storedTheme, setupDraft }] =
    await Promise.all([
      getSettings(),
      getTaskRetentionHours(),
      chrome.storage.local.get<{ theme?: Theme; setupDraft?: SetupDraft }>([
        'theme',
        'setupDraft',
      ]),
    ]);
  retention.value = String(retentionHours);
  selectedTheme = storedTheme || 'system';
  applyTheme();
  if (!settings.serverUrl || !settings.apiKey) {
    server.value = setupDraft?.serverUrl || '';
    key.value = setupDraft?.apiKey || '';
    setView('setup');
    return;
  }
  savedSettings = settings;
  fillSettings(settings);
  renderHome();
  setView('home');
  await refreshServer();
}
void init().catch(showError);

window.setInterval(() => {
  if (view === 'home' && document.visibilityState === 'visible')
    void refreshServer();
}, 30_000);
document.addEventListener('visibilitychange', () => {
  if (view === 'home' && document.visibilityState === 'visible')
    void refreshServer();
});
