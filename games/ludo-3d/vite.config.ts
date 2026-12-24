import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    port: 5179,
    open: false,
  },
  build: {
    outDir: 'dist',
    assetsInlineLimit: 4096,
  },
});
