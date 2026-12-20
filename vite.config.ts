import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';
import { PROD_API_URL } from './src/apiUrl.ts';
import { CONTENT } from './src/content.ts';

/** Sample guest for `npm run dev` with VITE_API_URL=/__mock (made-up data, not a real guest). */
const MOCK_GUEST = {
  guest: { envelopeName: 'Олега та Марії', salutation: 'Любі', name: 'Олег та Марія', participants: ['Олег', 'Марія'],
    plusOne: true, kids: true, stay: true, afterparty: true, task: '' },
  answer: null,
  contact: { name: 'Олена', phone: '+380000000000', jarUrl: 'https://send.monobank.ua/jar/', armyUrl: '', albumOpen: '' },
};

export default defineConfig({
  base: '/wedding-invite/',
  build: {
    rollupOptions: {
      input: { main: resolve(import.meta.dirname, 'index.html'), album: resolve(import.meta.dirname, 'album/index.html') },
    },
  },
  plugins: [
    (() => {
      let apiUrl = PROD_API_URL;
      return {
        name: 'content-in-html',
        configResolved(config: { env: Record<string, string> }) { apiUrl = config.env.VITE_API_URL || PROD_API_URL; },
        transformIndexHtml: (html: string) => html.replaceAll('__DATE_LABEL__', CONTENT.dateLabel).replaceAll('__API_URL__', apiUrl),
      };
    })(),
    {
      name: 'mock-api',
      configureServer(server) {
        server.middlewares.use('/__mock', (req, res) => {
          const isAlbum = /[?&]album=/.test(req.url ?? '');
          const body = req.method === 'POST' ? { ok: true, left: 29 } : isAlbum ? { photos: [] } : MOCK_GUEST;
          setTimeout(() => {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(body));
          }, 1200);
        });
      },
    },
  ],
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.ts'],
  },
});
