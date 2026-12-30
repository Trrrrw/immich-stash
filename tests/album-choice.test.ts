import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { renderAlbumPicker, type PickerOptions } from '../src/album-picker.ts';

test(
  'ask-every-time keeps pending requests independent across tabs and a worker restart',
  { timeout: 2000 },
  async () => {
    const previousChrome = globalThis.chrome;
    let click!: (
      info: chrome.contextMenus.OnClickData,
      tab?: chrome.tabs.Tab,
    ) => void;
    let message!: (
      data: unknown,
      sender: chrome.runtime.MessageSender,
      respond: (value: unknown) => void,
    ) => unknown;
    let closeTab!: (tabId: number) => void;
    const session: Record<string, unknown> = {};
    const local: Record<string, any> = {
      albumUsage: {
        'https://immich.test|chosen': 2,
        'https://immich.test|other': 0,
        'https://immich.test|work': 5,
        'https://immich.test|archive': 2,
      },
    };
    const pickers: { target: chrome.scripting.InjectionTarget; options: PickerOptions }[] = [];
    const requests: string[] = [];
    const settings = {
      serverUrl: 'https://immich.test',
      apiKey: 'key',
      albumId: '$ask',
      saveSource: false,
    };
    let opened!: () => void;
    let saved!: () => void;

    Object.assign(globalThis, {
      chrome: {
        alarms: { create: async () => {}, clear: async () => true, onAlarm: { addListener: () => {} } },
        i18n: previousChrome.i18n,
        storage: {
          onChanged: { addListener: () => {} },
          local: {
            setAccessLevel: async () => {},
            get: async () => ({ settings, ...local }),
            set: async (data: Record<string, any>) => {
              Object.assign(local, structuredClone(data));
              if (data.saveTasks) saved?.();
            },
          },
          session: {
            get: async (keys?: string | string[]) => {
              if (typeof keys === 'string') {
                return keys in session ? { [keys]: structuredClone(session[keys]) } : {};
              }
              return structuredClone(session);
            },
            set: async (data: Record<string, unknown>) => {
              Object.assign(session, structuredClone(data));
            },
            remove: async (key: string) => {
              delete session[key];
            },
          },
        },
        runtime: {
          onInstalled: { addListener: () => {} },
          onStartup: { addListener: () => {} },
          onMessage: {
            addListener: (fn: typeof message) => {
              message = fn;
            },
          },
        },
        tabs: { onRemoved: { addListener: (fn: typeof closeTab) => { closeTab = fn; } } },
        contextMenus: {
          onClicked: {
            addListener: (fn: typeof click) => {
              click = fn;
            },
          },
        },
        scripting: {
          executeScript: async (options: {
            func: unknown;
            args: [PickerOptions];
            target: chrome.scripting.InjectionTarget;
          }) => {
            if (options.func === renderAlbumPicker) {
              pickers.push({
                target: options.target,
                options: options.args[0],
              });
              opened();
            }
            return [{ documentId: documentId(options.target.tabId) }];
          },
        },
      },
    });
    mock.method(
      globalThis,
      'fetch',
      async (url: string, init?: RequestInit) => {
        requests.push(url);
        if (url.endsWith('/api-keys/me'))
          return Response.json({ permissions: ['all'] });
        if (url.endsWith('/api/albums'))
          return Response.json([
            { id: 'chosen', albumName: 'Travel' },
            { id: 'other', albumName: 'Games' },
            { id: 'work', albumName: 'Work' },
            { id: 'archive', albumName: 'Archive' },
          ]);
        if (url === info.srcUrl || url === otherInfo.srcUrl)
          return new Response(
            new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1]),
          );
        if (url === 'https://immich.test/api/assets')
          return Response.json({ id: 'asset', status: 'created' });
        assert.match(url, /^https:\/\/immich\.test\/api\/albums\/(chosen|other)\/assets$/);
        assert.deepEqual(JSON.parse(String(init?.body)), { ids: ['asset'] });
        return Response.json([{ id: 'asset', success: true }]);
      },
    );
    const info = {
      menuItemId: 'save-to-immich',
      srcUrl: 'https://img.test/a.png',
      pageUrl: 'https://page.test',
      editable: false,
    };
    const otherInfo = { ...info, srcUrl: 'https://img.test/b.png', pageUrl: 'https://other.test' };
    const documentId = (tabId: number) => `document-${tabId}`;
    async function open(tabId: number, source = info) {
      const opening = new Promise<void>((resolve) => { opened = resolve; });
      click(source, { id: tabId } as chrome.tabs.Tab);
      await opening;
      return pickers.at(-1)!;
    }
    function send(data: object, tabId: number, docId = documentId(tabId)): Promise<unknown> {
      return new Promise((resolve) => {
        message(data, { tab: { id: tabId }, documentId: docId } as chrome.runtime.MessageSender, resolve);
      });
    }
    function waitForSaves(count: number): Promise<void> {
      return new Promise((resolve) => {
        saved = () => {
          if (local.saveTasks.filter((task: { state: string }) => task.state === 'success').length === count)
            resolve();
        };
      });
    }
    const expired = { ok: false, error: '本次保存已取消，请重新右键保存图片' };

    try {
      await import('../src/background.ts');
      const first = await open(42);
      const other = await open(43, otherInfo);
      assert.deepEqual(first.target, { tabId: 42, documentIds: [documentId(42)] });
      assert.equal(first.options.labels.title, '选择相册');
      assert.equal(JSON.stringify(first.options).includes('apiKey'), false);
      assert.deepEqual(requests, []);
      const list = { type: 'getAlbumChoices', requestId: first.options.requestId };
      assert.deepEqual(await send(list, 42), {
        ok: true,
        albums: [
          { id: 'work', albumName: 'Work' },
          { id: 'archive', albumName: 'Archive' },
          { id: 'chosen', albumName: 'Travel' },
          { id: 'other', albumName: 'Games' },
        ],
      });
      assert.deepEqual(requests.splice(0), [
        'https://immich.test/api/api-keys/me',
        'https://immich.test/api/albums',
      ]);
      assert.deepEqual(await send({ ...list, type: 'cancelAlbumChoice' }, 42), { ok: true });
      assert.deepEqual(await send(list, 42), expired);
      assert.deepEqual(requests, []);

      const { options: pending } = await open(42);
      await import(`../src/background.ts?restart=${Date.now()}`);
      const confirm = { type: 'saveToAlbum', requestId: pending.requestId, albumId: 'chosen' };
      assert.deepEqual(await send({ ...confirm, requestId: first.options.requestId }, 42), expired);
      assert.deepEqual(await send(confirm, 42, 'old-document'), expired);
      assert.deepEqual(await send(confirm, 43, documentId(42)), expired);
      assert.deepEqual(requests, []);

      const bothSaved = waitForSaves(2);
      assert.deepEqual(await Promise.all([
        send(confirm, 42),
        send({ ...confirm, requestId: other.options.requestId, albumId: 'other' }, 43),
        send(confirm, 42),
      ]), [{ ok: true }, { ok: true }, expired]);
      await bothSaved;
      assert.deepEqual(requests.splice(0), [
        info.srcUrl,
        'https://immich.test/api/assets',
        'https://immich.test/api/albums/chosen/assets',
        otherInfo.srcUrl,
        'https://immich.test/api/assets',
        'https://immich.test/api/albums/other/assets',
      ]);
      assert.deepEqual(session, {});

      const reopened = await open(42);
      const otherReopened = await open(43, otherInfo);
      assert.equal(reopened.options.selectedAlbumId, 'chosen');
      assert.equal(otherReopened.options.selectedAlbumId, 'other');

      const replacement = await open(42);
      assert.deepEqual(await send({ ...list, requestId: reopened.options.requestId }, 42), expired);
      closeTab(43);
      assert.deepEqual(await send({ ...list, requestId: otherReopened.options.requestId }, 43), expired);
      const librarySaved = waitForSaves(3);
      assert.deepEqual(await send({ ...confirm, requestId: replacement.options.requestId, albumId: '' }, 42), { ok: true });
      await librarySaved;
      await new Promise((resolve) => setImmediate(resolve));
      assert.deepEqual(requests, [info.srcUrl, 'https://immich.test/api/assets']);
      assert.equal(settings.albumId, '$ask');
      assert.deepEqual(session, {});

      // A page without a valid HTTP hostname (e.g. about:blank) still saves without crashing.
      const blankPicker = await open(44, { ...info, pageUrl: 'about:blank' });
      assert.equal(blankPicker.options.selectedAlbumId, '');
      const blankSaved = waitForSaves(4);
      assert.deepEqual(await send({ ...confirm, requestId: blankPicker.options.requestId, albumId: 'chosen' }, 44), { ok: true });
      await blankSaved;
      assert.deepEqual(session, {});
    } finally {
      mock.restoreAll();
      Object.assign(globalThis, { chrome: previousChrome });
    }
  },
);

test(
  'a stalled picker injection in one tab does not block album choices in another tab',
  { timeout: 2000 },
  async () => {
    const previousChrome = globalThis.chrome;
    let click!: (info: chrome.contextMenus.OnClickData, tab?: chrome.tabs.Tab) => void;
    let message!: (
      data: unknown,
      sender: chrome.runtime.MessageSender,
      respond: (value: unknown) => void,
    ) => unknown;
    const session: Record<string, unknown> = {};
    const local: Record<string, any> = {};
    const pickers = new Map<number, PickerOptions>();
    const settings = {
      serverUrl: 'https://immich.test',
      apiKey: 'key',
      albumId: '$ask',
      saveSource: false,
    };
    let releaseStalled!: () => void;
    const stalled = new Promise<void>((resolve) => { releaseStalled = resolve; });
    let stalledStarted!: () => void;
    const waitStalledStarted = new Promise<void>((resolve) => { stalledStarted = resolve; });
    let readyTabB!: () => void;
    const waitReadyTabB = new Promise<void>((resolve) => { readyTabB = resolve; });

    Object.assign(globalThis, {
      chrome: {
        alarms: { create: async () => {}, clear: async () => true, onAlarm: { addListener: () => {} } },
        i18n: previousChrome.i18n,
        storage: {
          onChanged: { addListener: () => {} },
          local: {
            setAccessLevel: async () => {},
            get: async () => ({ settings, ...local }),
            set: async (data: Record<string, any>) => { Object.assign(local, structuredClone(data)); },
          },
          session: {
            get: async (key?: string) => (key && key in session ? { [key]: structuredClone(session[key]) } : {}),
            set: async (data: Record<string, unknown>) => { Object.assign(session, structuredClone(data)); },
            remove: async (key: string) => { delete session[key]; },
          },
        },
        runtime: {
          onInstalled: { addListener: () => {} },
          onStartup: { addListener: () => {} },
          onMessage: { addListener: (fn: typeof message) => { message = fn; } },
        },
        tabs: { onRemoved: { addListener: () => {} } },
        contextMenus: { onClicked: { addListener: (fn: typeof click) => { click = fn; } } },
        scripting: {
          executeScript: async (options: {
            func: unknown;
            args?: [PickerOptions];
            target: { tabId: number };
          }) => {
            if (options.func === renderAlbumPicker && options.args) {
              pickers.set(options.target.tabId, options.args[0]);
              if (options.target.tabId === 101) {
                stalledStarted();
                await stalled;
              } else if (options.target.tabId === 102) {
                readyTabB();
              }
            }
            return [{ documentId: `doc-${options.target.tabId}` }];
          },
        },
      },
    });

    mock.method(globalThis, 'fetch', async (url: string) => {
      if (url.endsWith('/api-keys/me')) return Response.json({ permissions: ['all'] });
      if (url.endsWith('/api/albums')) return Response.json([{ id: 'a1', albumName: 'Travel' }]);
      return new Response(new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1]));
    });

    const baseInfo = {
      menuItemId: 'save-to-immich',
      srcUrl: 'https://img.test/pic.png',
      pageUrl: 'https://site.test/post',
      editable: false,
    };

    try {
      await import(`../src/background.ts?isolated=${Date.now()}`);
      click(baseInfo, { id: 101 } as chrome.tabs.Tab);
      await waitStalledStarted;

      click(baseInfo, { id: 102 } as chrome.tabs.Tab);
      await waitReadyTabB;

      const reply = await new Promise<unknown>((resolve) => {
        message(
          { type: 'getAlbumChoices', requestId: pickers.get(102)!.requestId },
          { tab: { id: 102 }, documentId: 'doc-102' } as chrome.runtime.MessageSender,
          resolve,
        );
      });
      assert.deepEqual(reply, {
        ok: true,
        albums: [{ id: 'a1', albumName: 'Travel' }],
      });
      releaseStalled();
    } finally {
      releaseStalled();
      mock.restoreAll();
      Object.assign(globalThis, { chrome: previousChrome });
    }
  },
);
