import { defineConfig } from 'vitest/config';

// component tests run in jsdom; the 3D view is not rendered here (no WebGL in jsdom)
export default defineConfig({
  esbuild: { jsx: 'automatic' },
  test: { environment: 'jsdom', include: ['test/**/*.test.{ts,tsx}'] },
});
