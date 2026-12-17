import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// https://vite.dev/config/
export default defineConfig({
  base: '/Pok-Tool/',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['src/test/setup.ts'],
    // Longer than the 5 s `findBy…` wait in setup.ts, so a missing element fails with its own
    // message rather than a timeout.
    testTimeout: 20_000,
  },
});
