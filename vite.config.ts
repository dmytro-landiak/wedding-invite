import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/wedding-invite/',
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.ts'],
  },
});
