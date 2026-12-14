import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { sitemapFile } from './scripts/sitemap.js'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), sitemapFile()],
  base: '/aupaircentral/',
})
