import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
  test: {
    // jsdom statt node: die Tests rendern React-Komponenten.
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // Tests liegen als *.test.ts / *.test.tsx neben dem getesteten Code.
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    exclude: ['node_modules/**', 'dist/**', 'backup_pnp_*/**'],
    // Kein globales describe/it/expect: die Testdateien importieren sie
    // explizit aus "vitest", damit `tsc --noEmit` ohne zusaetzliche
    // tsconfig-Typen gruen bleibt.
    globals: false,
    restoreMocks: true,
  },
});
