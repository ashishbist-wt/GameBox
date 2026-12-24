import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    port: 5182,
    open: false,
    // Online rooms: run `npm run preview` at the repository root as well.
    proxy: { '/api': { target: 'http://127.0.0.1:4173', ws: true } },
  },
  build: {
    outDir: 'dist',
    assetsInlineLimit: 4096,
  },
});
