import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'
import prettier from 'eslint-config-prettier/flat'

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Formatting is Prettier's job; turn off the ESLint rules that fight it.
  prettier,
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'coverage/**',
    'next-env.d.ts',
    // Teammates' services: separate apps with their own tooling.
    'verifier/**',
    'remediation/**',
    'cli/**',
    'e2e/**',
    'factory-local/**',
    'scripts/**',
  ]),
])

export default eslintConfig
