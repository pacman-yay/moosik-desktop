import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import electron from 'vite-plugin-electron'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    electron([
      {
        entry: 'electron/main.js',
        vite: {
          build: {
            rollupOptions: {
              external: ['youtube-dl-exec', 'yt-search']
            }
          }
        }
      },
      {
        entry: 'electron/preload.cjs',
        onstart(options) {
          options.reload()
        },
        vite: {
          build: {
            lib: {
              entry: 'electron/preload.cjs',
              formats: ['cjs']
            },
            rollupOptions: {
              output: {
                entryFileNames: '[name].cjs'
              }
            }
          }
        }
      }
    ]),
  ],
})
