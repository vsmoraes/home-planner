import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  base: './',
  resolve: { dedupe: ['three'] },
  build: {
    target: 'es2022',
    rollupOptions: {
      input: { planner: resolve('index.html'), photo: resolve('photo.html') },
    },
  },
});
