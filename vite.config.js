import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    assetsInlineLimit: 1500000,
  },
  server: {
    port: 5174,
    proxy: {
      // Optional local Field Log uplink. When it is not running the app shows
      // the static canon instead of a dead chat box.
      '/api/lore': { target: 'http://127.0.0.1:5175', changeOrigin: true },
    },
  },
})
