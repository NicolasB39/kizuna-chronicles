import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages sert le site sous /<nom-du-depot>/
export default defineConfig({
  base: '/kizuna-chronicles/',
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? 'dev'),
  },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'logo.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Kizuna Chronicles',
        short_name: 'Kizuna',
        description: 'Gacha idle de style anime',
        lang: 'fr',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0f0c1d',
        theme_color: '#0f0c1d',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        // Appui long sur l'icône de l'appli installée
        shortcuts: [
          { name: 'Combat', short_name: 'Combat', url: './?tab=combat', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
          { name: 'Invoquer', short_name: 'Invoquer', url: './?tab=summon', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
          { name: 'Quêtes et expéditions', short_name: 'Quêtes', url: './?tab=quests', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        // Les URL des raccourcis (?tab=…) doivent aussi s'ouvrir hors ligne
        // (en gardant ceux que Workbox ignore par défaut)
        ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /^tab$/],
        globPatterns: ['**/*.{js,css,html,svg,png,webp,jpg,ico,woff2}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
});
