import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const tauriDevHost = process.env.TAURI_DEV_HOST
const inTauri = Boolean(process.env.TAURI_ENV_PLATFORM)

export default defineConfig({
  // GitHub Pages serves this repo at /trading-bot-app/. Local dev and the desktop shell stay at /.
  base: process.env.GITHUB_PAGES === 'true' ? '/trading-bot-app/' : '/',
  plugins: [react(), tailwindcss()],
  ...(inTauri
    ? {
        clearScreen: false,
        server: {
          port: 5173,
          strictPort: true,
          host: tauriDevHost || false,
          hmr: tauriDevHost
            ? {
                protocol: 'ws' as const,
                host: tauriDevHost,
                port: 1421,
              }
            : undefined,
          watch: {
            ignored: ['**/src-tauri/**'],
          },
        },
        build: {
          target: process.env.TAURI_ENV_PLATFORM === 'windows' ? 'chrome105' : 'safari13',
          minify: process.env.TAURI_ENV_DEBUG ? false : ('esbuild' as const),
          sourcemap: !!process.env.TAURI_ENV_DEBUG,
        },
      }
    : {}),
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
