import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command, isPreview }) => ({
  // The same production files are served at Vercel's root and under a subpath elsewhere.
  base: command === 'build' ? './' : isPreview ? '/daily-tracker-quest/' : '/',
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/zod/')) return 'validation';
        },
      },
    },
  },
  plugins: [
    react(),
    {
      name: 'offline-shell',
      apply: 'build',
      generateBundle: {
        order: 'post',
        handler(_, bundle) {
          const publicFiles = readdirSync('public').sort();
          const assets = Object.keys(bundle).sort();
          const version = createHash('sha256');
          for (const name of publicFiles) version.update(readFileSync('public/' + name));
          for (const name of assets) {
            const item = bundle[name];
            version.update(item.type === 'asset' ? item.source : item.code);
          }
          const worker = readFileSync('pwa/sw-template.js', 'utf8');
          version.update(worker);
          this.emitFile({
            type: 'asset',
            fileName: 'sw.js',
            source: worker.replace('__VERSION__', version.digest('hex').slice(0, 14))
              .replace('__FILES__', JSON.stringify([...new Set(['index.html', ...assets, ...publicFiles])])),
          });
        },
      },
    },
  ],
}));
