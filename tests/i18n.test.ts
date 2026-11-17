import { test } from 'node:test';
import assert from 'node:assert/strict';
import en from '../public/_locales/en/messages.json';
import zh from '../public/_locales/zh_CN/messages.json';
import { t } from '../src/i18n.ts';
import { setTestLocale } from './setup.ts';

test('Chinese and English cover the same UI and error messages', () => {
  assert.deepEqual(Object.keys(zh).sort(), Object.keys(en).sort());
});
test('uses browser localization for the context menu and dynamic error text', () => {
  setTestLocale('zh-CN');
  assert.equal(t('saveToImmich'), '保存到 Immich');
  assert.equal(t('apiError', ['权限不足', '403']), 'Immich 权限不足：HTTP 403');
  setTestLocale('en-US');
  assert.equal(t('saveToImmich'), 'Save to Immich');
  assert.equal(t('videosDetail', '42'), '42 videos');
  setTestLocale('zh-CN');
});
