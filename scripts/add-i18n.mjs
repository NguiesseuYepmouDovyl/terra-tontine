import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pagesDir = join(__dirname, '..', 'frontend', 'pages');
const INCLUDE = `<script src="../assets/js/i18n.js"></script>`;

let count = 0;
for (const file of readdirSync(pagesDir).filter((f) => f.endsWith('.html'))) {
  const path = join(pagesDir, file);
  let html = readFileSync(path, 'utf8');
  if (html.includes('assets/js/i18n.js')) { console.log(`• ${file}`); continue; }
  html = html.replace(/<\/body>/i, `${INCLUDE}\n</body>`);
  writeFileSync(path, html, 'utf8');
  count++;
  console.log(`✓ ${file}`);
}
console.log(`\n${count} pages : i18n.js inclus.`);
