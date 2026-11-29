import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const downloaderProxy = {
  '/dl': {
    target: 'http://127.0.0.1:8000',
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/dl/, ''),
  },
}

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: downloaderProxy,
  },
  preview: {
    proxy: downloaderProxy,
  },
})
