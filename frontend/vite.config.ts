import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// Vite 原生 loadEnv 读取 .env 文件，无需 fs/path/__dirname
const env = loadEnv('development', process.cwd(), 'VITE_')
const backendPort = env.VITE_BACKEND_PORT || '8767'

// eslint-disable-next-line no-console
console.log(`[vite] proxy /api → http://localhost:${backendPort}`)

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: `http://localhost:${backendPort}`,
        changeOrigin: true,
      },
    },
  },
})
