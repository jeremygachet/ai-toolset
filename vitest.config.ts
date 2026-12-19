import { defineConfig } from 'vitest/config';

export default defineConfig({
  // A busy machine must not fail a test: the default limit of 5 s was reached by a plain import.
  test: { environment: 'node', include: ['tests/**/*.test.ts'], testTimeout: 60_000 }
});
