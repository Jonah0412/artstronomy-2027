// Build only the redesign page:  npm run build:redesign  ->  dist/redesign/redesign.html
// The main site build (vite.config.mjs at the repo root) is not changed by the redesign.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));

export default defineConfig({
  root,
  base: process.env.PUBLIC_BASE || '/',
  publicDir: 'public',
  build: {
    outDir: 'dist/redesign',
    emptyOutDir: true,
    chunkSizeWarningLimit: 900,
    rollupOptions: { input: { redesign: fileURLToPath(new URL('../../redesign.html', import.meta.url)) } },
  },
  plugins: [react(), tailwindcss()],
});
