import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    setupFiles: ['./tests/setup.js'],
    environment: 'node',
    testTimeout: 20000, // 20s timeout in case mongodb-memory-server takes a moment to boot
  },
});
