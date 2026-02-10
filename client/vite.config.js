import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        // target: 'http://127.0.0.1:6000',
        target: 'http://152.136.15.26:6000',
        changeOrigin: true
      },
      '/uploads': {
        target: 'http://152.136.15.26:6000',
        // target: 'http://127.0.0.1:6000',
        changeOrigin: true
      }
    }
  }
})