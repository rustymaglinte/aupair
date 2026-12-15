import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { sitemapFile } from './scripts/sitemap.js'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), sitemapFile()],
  base: '/aupaircentral/',
  server: {
    // `npm run dev:server` answers the API, on the same origin as in production.
    proxy: { '/aupaircentral/api/': 'http://127.0.0.1:3000' },
  },
})
