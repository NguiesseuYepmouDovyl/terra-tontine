// Ajoute data-bind="userAvatar" aux avatars topbar restants + inclut topbar.js partout.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pagesDir = join(__dirname, '..', 'frontend', 'pages');

// data-alt (préfixe) des avatars topbar sans data-bind encore
const AVATARS = [
  'A close-up portrait of a diverse female professional with a warm smile,',
  'A warm and professional portrait of a community member smiling in a naturally lit room.',
  'A warm, professional portrait of a community member in a bright, naturally lit indoor setting.',
];

let count = 0;
for (const file of readdirSync(pagesDir).filter((f) => f.endsWith('.html'))) {
  const path = join(pagesDir, file);
  let html = readFileSync(path, 'utf8');
  const before = html;

  for (const alt of AVATARS) {
    // ajoute data-bind si pas déjà présent juste avant ce data-alt
    const needle = `<img class="w-full h-full object-cover" data-alt="${alt}`;
    if (html.includes(needle)) {
      html = html.replace(needle, `<img data-bind="userAvatar" class="w-full h-full object-cover" data-alt="${alt}`);
    }
  }

  // inclut topbar.js (après client.js idéalement) si absent
  if (!html.includes('assets/js/topbar.js')) {
    html = html.replace(/<\/body>/i, '<script src="../assets/js/topbar.js"></script>\n</body>');
  }

  if (html !== before) { writeFileSync(path, html, 'utf8'); count++; console.log(`✓ ${file}`); }
}
console.log(`\n${count} pages mises à jour (topbar).`);
