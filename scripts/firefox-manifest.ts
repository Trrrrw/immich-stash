import chromium from '../public/manifest.json' with { type: 'json' };

export function firefoxManifest() {
  const { minimum_chrome_version: _chromeVersion, ...shared } = chromium;
  return {
    ...shared,
    background: { scripts: ['background.js'], type: 'module' },
    browser_specific_settings: {
      gecko: {
        id: 'immich-stash@trrw.cn',
        strict_min_version: '153.0',
        data_collection_permissions: {
          required: ['authenticationInfo', 'websiteContent', 'browsingActivity'],
        },
      },
    },
  };
}
