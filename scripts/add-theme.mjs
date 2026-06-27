// Ajoute le script anti-flash (head) + l'inclusion de theme.js dans toutes les pages.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pagesDir = join(__dirname, '..', 'frontend', 'pages');

const PREPAINT =
  `<script>(function(){try{if(localStorage.getItem('terra_theme')==='dark')document.documentElement.classList.add('dark');}catch(e){}})();</script>`;
const INCLUDE = `<script src="../assets/js/theme.js"></script>`;

let count = 0;
for (const file of readdirSync(pagesDir).filter((f) => f.endsWith('.html'))) {
  const path = join(pagesDir, file);
  let html = readFileSync(path, 'utf8');
  const before = html;

  if (!html.includes("localStorage.getItem('terra_theme')")) {
    html = html.replace(/<\/head>/i, `${PREPAINT}\n</head>`);
  }
  if (!html.includes('assets/js/theme.js')) {
    html = html.replace(/<\/body>/i, `${INCLUDE}\n</body>`);
  }

  if (html !== before) { writeFileSync(path, html, 'utf8'); count++; console.log(`✓ ${file}`); }
}
console.log(`\n${count} pages mises à jour (thème).`);
