// QA-only suite: `npx vitest run --config qa/vitest.config.mts` (from remediation/).
// Kept out of the main `vitest run` (which includes **/*.test.ts) because several of these
// tests are expected to fail until the bugs they describe are fixed.
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: 'node',
    include: ['qa/**/*.qa.ts'],
    exclude: ['node_modules/**', '.next/**'],
  },
})
