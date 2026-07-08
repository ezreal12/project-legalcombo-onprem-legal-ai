import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // react() only transforms .jsx/.tsx files, so it's a no-op for the existing
  // Node-only .ts unit tests. Renderer component tests opt into jsdom per-file
  // via a `// @vitest-environment jsdom` pragma rather than globally, so the
  // (much larger) main/shared unit-test suite keeps running under plain node.
  plugins: [react()],
  test: {
    environment: 'node',
    include: [
      'tests/unit/**/*.test.ts',
      'tests/unit/**/*.test.tsx',
      'tests/integration/**/*.test.ts',
    ],
    setupFiles: ['tests/unit/setup/renderer.setup.ts'],
  },
})
