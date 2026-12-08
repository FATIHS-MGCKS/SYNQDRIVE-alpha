import path from 'path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@synq/evaluations-metrics': path.resolve(__dirname, '../shared/evaluations-metrics'),
      '@synq/evaluations-periods': path.resolve(__dirname, '../shared/evaluations-periods'),
      '@synq/evaluations-finance': path.resolve(__dirname, '../shared/evaluations-finance'),
      '@synq/evaluations-recommendations': path.resolve(__dirname, '../shared/evaluations-recommendations'),
      '@synq/money': path.resolve(__dirname, '../shared/money'),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    exclude: ['**/negative-harness-only/**'],
    setupFiles: ['./src/test/vitest.setup.ts'],
  },
});
