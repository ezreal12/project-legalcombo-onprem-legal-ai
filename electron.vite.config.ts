import { resolve } from 'node:path'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        input: {
          index: resolve(__dirname, 'src/main/index.ts'),
          // LLM utility-process sidecar -> out/main/llmHost.js (forked by main).
          llmHost: resolve(__dirname, 'src/utility/llm/host.ts'),
          // Corpus install sidecar (download + index build) -> out/main/corpusHost.js.
          corpusHost: resolve(__dirname, 'src/utility/corpus/host.ts'),
        },
      },
    },
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
  },
  renderer: {
    root: 'src/renderer',
    build: {
      rollupOptions: {
        input: { index: resolve(__dirname, 'src/renderer/index.html') },
      },
    },
    plugins: [react()],
  },
})
