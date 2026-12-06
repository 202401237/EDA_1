import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  const proxy = { '/api': env.INSUREIQ_DEV_BACKEND || 'http://127.0.0.1:8000' }
  return { server: { proxy }, preview: { proxy } }
})
