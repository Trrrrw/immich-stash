import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { renderSaveToast } from '../src/toast.ts';
import type { AlbumChoice } from '../src/save.ts';
import { renderAlbumPicker } from '../src/album-picker.ts';

// Exercise in-page cancellation, worker restart, and album confirmation.
test(
  'ask-every-time waits for a confirmed album, survives worker state loss, and cancels without uploading',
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
    const session: Record<string, any> = {};
    const local: Record<string, any> = {};
    const pickers: { target: unknown; options: any }[] = [];
    const requests: string[] = [];
    const settings = {
      serverUrl: 'https://immich.test',
      apiKey: 'key',
      albumId: '$ask',
      saveSource: false,
    };
    let opened!: () => void;
    let saved!: () => void;
    let completed = new Promise<void>((resolve) => {
      opened = resolve;
    });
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
              if (data.saveTasks?.at(-1)?.state === 'success') saved?.();
            },
          },
          session: {
            get: async () => session,
            set: async (data: Record<string, unknown>) => {
              Object.assign(session, data);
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
            args: any[];
            target: unknown;
          }) => {
            if (options.func === renderAlbumPicker) {
              pickers.push({
                target: options.target,
                options: options.args[0],
              });
              opened();
            }
            if (options.func === renderSaveToast) {

              return [{ documentId: 'source-document' }];
            }
            return [{ documentId: 'source-document' }];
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
          return Response.json([{ id: 'chosen', albumName: '收藏' }]);
        if (url === 'https://img.test/a.png')
          return new Response(
            new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1]),
          );
        if (url === 'https://immich.test/api/assets')
          return Response.json({ id: 'asset', status: 'created' });
        assert.equal(url, 'https://immich.test/api/albums/chosen/assets');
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
    try {
      await import('../src/background.ts');
      click(info, { id: 42 } as chrome.tabs.Tab);
      // Let the context-menu async handler reach the chooser.
      await completed;
      await new Promise((resolve) => setImmediate(resolve));
      assert.deepEqual(pickers[0].target, {
        tabId: 42,
        documentIds: ['source-document'],
      });
      assert.equal(pickers[0].options.labels.title, '选择相册');
      assert.equal(
        JSON.stringify(pickers[0].options).includes('apiKey'),
        false,
      );
      assert.deepEqual(requests, []);
      const first = await chrome.storage.session.get<{
        albumChoice: AlbumChoice;
      }>('albumChoice');
      const available = await new Promise<unknown>((resolve) => {
        message(
          { type: 'getAlbumChoices', requestId: first.albumChoice.id },
          {
            tab: { id: 42 },
            documentId: 'source-document',
          } as chrome.runtime.MessageSender,
          resolve,
        );
      });
      assert.deepEqual(available, {
        ok: true,
        albums: [{ id: 'chosen', albumName: '收藏' }],
      });
      assert.deepEqual(requests, [
        'https://immich.test/api/api-keys/me',
        'https://immich.test/api/albums',
      ]);
      requests.length = 0;

      await new Promise<unknown>((resolve) => {
        message(
          { type: 'cancelAlbumChoice', requestId: first.albumChoice.id },
          {
            tab: { id: 42 },
            documentId: 'source-document',
          } as chrome.runtime.MessageSender,
          resolve,
        );
      });
      assert.equal(session.albumChoice, undefined);
      assert.deepEqual(requests, []);

      completed = new Promise<void>((resolve) => {
        opened = resolve;
      });
      click(info, { id: 42 } as chrome.tabs.Tab);
      await completed;
      await new Promise((resolve) => setImmediate(resolve));
      const { albumChoice: pending } = await chrome.storage.session.get<{
        albumChoice: AlbumChoice;
      }>('albumChoice');
      await import(`../src/background.ts?restart=${Date.now()}`);
      assert.equal(pending.selection.srcUrl, info.srcUrl);
      const staleReply = new Promise<unknown>((resolve) => {
        message(
          { type: 'saveToAlbum', requestId: 'stale', albumId: 'chosen' },
          {
            tab: { id: 42 },
            documentId: 'source-document',
          } as chrome.runtime.MessageSender,
          resolve,
        );
      });
      assert.equal(((await staleReply) as { ok: boolean }).ok, false);
      assert.deepEqual(requests, []);

      // A different document cannot confirm this page's chooser request.
      let rejectedReply: unknown;
      message(
        { type: 'saveToAlbum', requestId: pending.id, albumId: 'chosen' },
        {
          tab: { id: 42 },
          documentId: 'different-document',
        } as chrome.runtime.MessageSender,
        (v) => {
          rejectedReply = v;
        },
      );
      await new Promise((resolve) => setImmediate(resolve));
      assert.equal((rejectedReply as { ok: boolean }).ok, false);
      assert.deepEqual(requests, []);

      const finished = new Promise<void>((resolve) => {
        saved = resolve;
      });
      const reply = new Promise<any>((resolve) => {
        message(
          { type: 'saveToAlbum', requestId: pending.id, albumId: 'chosen' },
          {
            tab: { id: 42 },
            documentId: 'source-document',
          } as chrome.runtime.MessageSender,
          resolve,
        );
      });
      assert.deepEqual(await reply, { ok: true });
      await finished;
      await new Promise((resolve) => setImmediate(resolve));
      assert.equal(session.albumChoice, undefined);
      assert.equal(settings.albumId, '$ask');
      assert.equal(local.saveTasks[0].state, 'success');
      assert.deepEqual(requests, [
        'https://img.test/a.png',
        'https://immich.test/api/assets',
        'https://immich.test/api/albums/chosen/assets',
      ]);
      requests.length = 0;
      completed = new Promise<void>((resolve) => {
        opened = resolve;
      });
      click(info, { id: 42 } as chrome.tabs.Tab);
      await completed;
      await new Promise((resolve) => setImmediate(resolve));
      assert.equal(pickers.at(-1)!.options.selectedAlbumId, 'chosen');
      const next = await chrome.storage.session.get<{
        albumChoice: AlbumChoice;
      }>('albumChoice');
      const librarySaved = new Promise<void>((resolve) => {
        saved = resolve;
      });
      await new Promise<unknown>((resolve) => {
        message(
          { type: 'saveToAlbum', requestId: next.albumChoice.id, albumId: '' },
          {
            tab: { id: 42 },
            documentId: 'source-document',
          } as chrome.runtime.MessageSender,
          resolve,
        );
      });
      await librarySaved;
      await new Promise((resolve) => setImmediate(resolve));
      assert.deepEqual(requests, [
        'https://img.test/a.png',
        'https://immich.test/api/assets',
      ]);
      assert.equal(settings.albumId, '$ask');
    } finally {
      mock.restoreAll();
      Object.assign(globalThis, { chrome: previousChrome });
    }
  },
);
