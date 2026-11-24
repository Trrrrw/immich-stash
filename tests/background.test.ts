import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { renderSaveToast, type ToastMessage } from '../src/toast.ts';

test('closing the source tab during download still uploads and retains success in the popup', async () => {
  let click:
    | ((info: chrome.contextMenus.OnClickData, tab?: chrome.tabs.Tab) => void)
    | undefined;
  let installed: (() => void) | undefined;
  let menu: unknown;
  let injectedTarget: unknown;
  const session: Record<string, unknown> = {};
  const local: Record<string, any> = {};
  const requests: string[] = [];
  const toasts: { target: unknown; message: ToastMessage }[] = [];
  let systemNotifications = 0;
  let badges = 0;
  let badgeText = 'ERR';
  let closed = false;
  let release!: () => void;
  const downloading = new Promise<void>((resolve) => { release = resolve; });
  let started!: () => void;
  const downloadStarted = new Promise<void>((resolve) => { started = resolve; });
  let done!: () => void;
  const completed = new Promise<void>((resolve) => {
    done = resolve;
  });
  const settings = {
    serverUrl: 'http://nas:2283',
    apiKey: 'key',
    albumId: '',
    saveSource: false,
  };
  const previousChrome = globalThis.chrome;
  Object.assign(globalThis, {
    chrome: {
        alarms: { create: async () => {}, clear: async () => true, onAlarm: { addListener: () => {} } },
      i18n: previousChrome.i18n,
      storage: {
        onChanged: { addListener: () => {} },
        local: {
          get: async () => ({ settings, ...local }),
          set: async (items: Record<string, any>) => {
            Object.assign(local, structuredClone(items));
            if (items.saveTasks?.some((task: any) => task.state === 'success')) done();
          },
        },
        session: {
          get: async () => session,
          remove: async () => {},
          set: async (items: Record<string, unknown>) => {
            Object.assign(session, items);
          },
        },
      },
      runtime: {
        onStartup: { addListener: () => {} },
        onMessage: { addListener: () => {} },
        onInstalled: {
          addListener: (listener: () => void) => {
            installed = listener;
          },
        },
      },
      contextMenus: {
        removeAll: (callback: () => void) => callback(),
        create: (options: unknown) => {
          menu = options;
        },
        onClicked: {
          addListener: (listener: typeof click) => {
            click = listener;
          },
        },
      },
      tabs: { onRemoved: { addListener: () => {} } },
      scripting: {
        executeScript: async (options: {
          target: unknown;
          func: unknown;
          args?: unknown[];
        }) => {
          if (closed) throw new Error('No tab with id: 42');
          if (options.func === renderSaveToast) {
            const message = options.args![0] as ToastMessage;
            toasts.push({ target: options.target, message });

            return [{ documentId: 'document-top' }];
          }
          injectedTarget = options.target;
          return [
            {
              result: {
                srcset: 'https://cdn.test/full.png 2000w',
                baseUrl: 'https://page.test/',
              },
            },
          ];
        },
      },
      permissions: {
        contains: () => {
          throw new Error('Unexpected per-domain permission check');
        },
      },
      action: {
        setBadgeBackgroundColor: async () => {},
        setBadgeText: async ({ text }: { text: string }) => {
          badgeText = text;
          if (text) badges++;
        },
        setTitle: async () => {},
      },
      notifications: {
        create: async () => {
          systemNotifications++;
          done();
          return 'notice';
        },
      },
    },
  });
  mock.method(
    globalThis,
    'fetch',
    async (url: string | URL | Request, init?: RequestInit) => {
      requests.push(String(url));
      if (String(url) === 'https://cdn.test/full.png') {
        started();
        await downloading;
        assert.equal(new Headers(init?.headers).has('x-api-key'), false);
        return new Response(
          new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1]),
          { headers: { 'content-type': 'image/png' } },
        );
      }
      assert.equal(String(url), 'http://nas:2283/api/assets');
      assert.equal(new Headers(init?.headers).get('x-api-key'), 'key');
      return Response.json({ id: 'asset', status: 'created' }, { status: 201 });
    },
  );
  try {
    await import('../src/background.ts');
    installed!();
    assert.deepEqual(menu, {
      id: 'save-to-immich',
      title: '保存到 Immich',
      contexts: ['image'],
    });
    click!(
      {
        menuItemId: 'save-to-immich',
        srcUrl: 'https://cdn.test/small.png',
        pageUrl: 'https://page.test/post',
        frameId: 0,
        editable: false,
      },
      { id: 42 } as chrome.tabs.Tab,
    );
    await downloadStarted;
    closed = true;
    release();
    await completed;
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(injectedTarget, { tabId: 42, frameIds: [0] });
    assert.equal(local.saveTasks[0].state, 'success');
    assert.equal(local.saveTasks[0].settings.apiKey, undefined);
    assert.equal(toasts[0].message.message, '已加入保存队列');
    assert.equal(toasts[0].message.theme, 'system');
    assert.equal(toasts.length, 1);
    assert.equal(systemNotifications, 0);
    assert.equal(badges, 0);
    assert.equal(badgeText, '');
    assert.deepEqual(
      toasts.map((toast) => toast.message.state),
      ['success'],
    );
    assert.deepEqual(requests, [
      'https://cdn.test/full.png',
      'http://nas:2283/api/assets',
    ]);
  } finally {
    mock.restoreAll();
    Object.assign(globalThis, { chrome: previousChrome });
  }
});
