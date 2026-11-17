import { defineConfig } from 'vite';
import { firefoxManifest } from './scripts/firefox-manifest.ts';

export default defineConfig(({ mode }) => {
  const firefox = mode === 'firefox';
  return {
    plugins: firefox ? [{
      name: 'firefox-manifest',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'manifest.json',
          source: JSON.stringify(firefoxManifest(), null, 2) + '\n',
        });
      },
    }] : [],
    build: {
      target: firefox ? 'firefox153' : 'chrome120',
      outDir: firefox ? 'dist-firefox' : 'dist',
      rolldownOptions: {
        input: {
          popup: 'popup.html',
          background: 'src/background.ts',
        },
        output: { entryFileNames: '[name].js' },
      },
    },
  };
});
