import { defineConfig } from 'vite';

const proxy = { '/api': 'http://localhost:3005' };
export default defineConfig({
  resolve: { dedupe: ['three'] },
  server: { proxy },
  preview: { proxy },
});
