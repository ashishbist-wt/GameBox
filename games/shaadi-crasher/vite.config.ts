import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    port: 5177,
    open: false,
  },
  build: {
    outDir: 'dist',
    assetsInlineLimit: 4096,
  },
});
