// Remplace le CDN Tailwind + le script de config par le CSS pré-compilé dans toutes les pages.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pagesDir = join(__dirname, '..', 'frontend', 'pages');

const files = readdirSync(pagesDir).filter((f) => f.endsWith('.html'));
let count = 0;

for (const file of files) {
  const path = join(pagesDir, file);
  let html = readFileSync(path, 'utf8');
  const before = html;

  // 1) Supprime le script du CDN Tailwind
  html = html.replace(/[ \t]*<script src="https:\/\/cdn\.tailwindcss\.com[^"]*"><\/script>\s*\n?/i, '');

  // 2) Remplace le script de config par le lien vers le CSS compilé
  html = html.replace(
    /<script src="(\.\.\/)?assets\/js\/tailwind-config\.js"><\/script>/i,
    '<link rel="stylesheet" href="$1assets/css/tailwind.css"/>',
  );

  if (html !== before) {
    writeFileSync(path, html, 'utf8');
    console.log(`✓ ${file}`);
    count++;
  } else {
    console.log(`• ${file} (inchangé)`);
  }
}
console.log(`\n${count} pages basculées sur le CSS compilé.`);
