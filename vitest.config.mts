import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  resolve: { tsconfigPaths: true },
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: ['**/*.test.{ts,tsx}'],
    exclude: [
      '**/node_modules/**',
      '.next/**',
      // The verifier and repair service are separate apps with their own tests.
      'verifier/**',
      'remediation/**',
      'cli/**',
      'e2e/**',
      'factory-local/**',
      'scripts/**',
    ],
  },
})
