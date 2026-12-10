import { copyFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve('dist/client');
const base = '/artstronomy-2026';

// The AR poster and the legacy radio page are standalone pages that Vite does not rewrite:
// prefix their runtime absolute URLs with the Pages base.
function visit(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) { visit(file); continue; }
    if (!/\.(?:html|js|css|json)$/.test(entry.name)) continue;
    if (!['ar-poster', 'radio-scanner'].some((d) => file.includes(`${path.sep}${d}${path.sep}`))) continue; // the app itself uses import.meta.env.BASE_URL
    const source = readFileSync(file, 'utf8');
    const result = source.replace(/(["'`(=])\/(assets|fonts|mediapipe|ar-poster|radio-scanner|cosmic)(?=[/"'`)])/g, `$1${base}/$2`);
    if (result !== source) writeFileSync(file, result);
  }
}
visit(root);

// GitHub Pages serves 404.html for unknown paths: the SPA shell renders <NotFound /> for any path other than "/".
copyFileSync(path.join(root, 'index.html'), path.join(root, '404.html'));
writeFileSync(path.join(root, '.nojekyll'), '');
console.log('Prepared GitHub Pages build: standalone page paths prefixed, 404.html written.');
