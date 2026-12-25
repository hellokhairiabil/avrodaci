import { defineConfig } from 'vite';

// The docs read tokens, components and logos straight from the folders next to them.
export default defineConfig({
  root: 'docs',
  base: './',
  server: { fs: { allow: ['..'] } },
  build: { outDir: '../dist-docs', emptyOutDir: true },
});
