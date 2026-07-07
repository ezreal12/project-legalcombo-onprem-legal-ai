import { defineConfig } from 'vitest/config'

// Opt-in live-network suite. NOT part of `npm run test:unit`; run explicitly via
// `npm run test:integration` (sets RUN_LIVE_INGEST=1). Kept in a separate config
// so the default unit suite stays fast and fully offline.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/integration/**/*.test.ts'],
    testTimeout: 600000,
  },
})
