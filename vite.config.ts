import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwind()],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:' + (process.env.API_PORT || 8787),
        changeOrigin: false,
      },
    },
  },
})
