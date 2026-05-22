import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],

  root: 'Frontend',
  publicDir: '../public',

  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rollupOptions: {
      output: {
        // FIX: manualChunks must be a function, not an object literal
        manualChunks(id) {
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom') || id.includes('react-router-dom')) {
            return 'react-vendor'
          }
          if (id.includes('framer-motion')) {
            return 'motion'
          }
          if (id.includes('zustand')) {
            return 'store'
          }
        },
      },
    },
  },

  server: {
    port: 5173,
    proxy: {
      '/api': {
        // Dev: proxy to local backend if running, otherwise point to Vercel.
        // Change target to your Vercel URL when working without local backend:
        // target: 'https://YOUR-PROJECT.vercel.app',
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
})