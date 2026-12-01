import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: process.env.GITHUB_PAGES_BASE_PATH ?? '/',
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: true,
    rollupOptions: {
      // v3 "Una hoja" at /, the v2 dashboard archived at /v2/, and /hoja/
      // (its address before v3) redirecting to /.
      input: {
        main: 'index.html',
        v2: 'v2/index.html',
        hoja: 'hoja/index.html',
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'functions/**/*.test.ts'],
  },
});
