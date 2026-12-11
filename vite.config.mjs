import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite'; // used by redesign.html only: it acts on CSS that imports tailwindcss

// The design spec writes every size as "Nu" (1u = 100vw / design-width). This tiny plugin rewrites
// `16u` -> `calc(16 * var(--u))` inside src/styles/**/*.css so the stylesheets can use the spec's notation.
const unitPlugin = () => ({
  name: 'artstronomy-u-unit',
  enforce: 'pre',
  transform(code, id) {
    const file = id.split('?')[0];
    if (!file.endsWith('.css') || !file.includes('/src/styles/')) return null;
    return { code: code.replace(/(?<![\w.#-])(-?\d*\.?\d+)u(?![\w-])/g, 'calc($1 * var(--u))'), map: null };
  },
});

export default defineConfig({
  base: process.env.PUBLIC_BASE || '/',
  build: { outDir: 'dist/client', chunkSizeWarningLimit: 800 },
  optimizeDeps: { entries: ['index.html', 'redesign.html'], include: ['react', 'react-dom/client'] },
  server: { host: '0.0.0.0', warmup: { clientFiles: ['./src/main.jsx'] } },
  plugins: [unitPlugin(), react(), tailwindcss()],
});
