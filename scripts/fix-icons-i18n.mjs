// Corrige : (1) lang="fr" sur les pages, (2) translate="no" sur les icônes Material Symbols
// pour empêcher la traduction auto du navigateur de casser les ligatures d'icônes.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..', 'frontend');
const pagesDir = join(root, 'pages');

function addNoTranslateToIcons(html) {
  // Ajoute translate="no" devant class="material-symbols-outlined" (si pas déjà présent)
  return html.replace(
    /(?<!translate="no" )class="material-symbols-outlined/g,
    'translate="no" class="material-symbols-outlined',
  );
}

// 1) Pages HTML : lang + icônes
let pageCount = 0;
for (const file of readdirSync(pagesDir).filter((f) => f.endsWith('.html'))) {
  const path = join(pagesDir, file);
  let html = readFileSync(path, 'utf8');
  const before = html;
  html = html.replace(/<html([^>]*)\slang="en"/i, '<html$1 lang="fr"');
  html = addNoTranslateToIcons(html);
  if (html !== before) { writeFileSync(path, html, 'utf8'); pageCount++; console.log(`✓ page ${file}`); }
}

// 2) Fichiers JS qui génèrent des icônes
function walk(dir) {
  let files = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) files = files.concat(walk(p));
    else if (e.name.endsWith('.js')) files.push(p);
  }
  return files;
}
let jsCount = 0;
for (const path of walk(join(root, 'assets', 'js'))) {
  let js = readFileSync(path, 'utf8');
  const before = js;
  js = addNoTranslateToIcons(js);
  if (js !== before) { writeFileSync(path, js, 'utf8'); jsCount++; console.log(`✓ js   ${path.split('assets')[1]}`); }
}

console.log(`\n${pageCount} pages + ${jsCount} fichiers JS corrigés.`);
