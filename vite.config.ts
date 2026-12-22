import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages için: BASE=/repo-adi/ npm run build
const base = process.env.BASE ?? '/'

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'PS Turnuva',
        short_name: 'Turnuva',
        description: '2v2 FC turnuva takibi',
        lang: 'tr',
        // PC'de pencere olarak açılsın; iPad'de fullscreen ile aynı görünür
        display: 'standalone',
        orientation: 'landscape',
        background_color: '#0a0f1e',
        theme_color: '#0a0f1e',
        start_url: base,
        scope: base,
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: 'index.html',
      },
    }),
  ],
  // idb-keyval inline: testlerde modülle birlikte sıfırlansın, veritabanı bağlantısı testler arası sızmasın
  test: { environment: 'node', server: { deps: { inline: ['idb-keyval'] } } },
} as any)
