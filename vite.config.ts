import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { localStore } from './server/store'
import { api } from './server/api'
export default defineConfig(({ mode }) => {
  const handler = api(loadEnv(mode, process.cwd(), 'DEMO_'), localStore(mode === 'test'))
  return {
    plugins: [
      react(),
      {
        name: 'plarea-demo',
        configureServer(s) {
          s.middlewares.use('/api', handler)
        },
        configurePreviewServer(s) {
          s.middlewares.use('/api', handler)
        },
      },
    ],
    server: { fs: { deny: ['.env', '.env.*', '**/*.{crt,pem}', '**/.git/**', '**/.plarea/**'] } },
  }
})
