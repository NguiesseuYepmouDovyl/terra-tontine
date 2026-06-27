import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pagesDir = join(__dirname, '..', 'frontend', 'pages');

const TEXT = {
  '+12% from last month': '+12 % vs mois dernier',
  'View All 12 Participants': 'Voir les 12 participants',
};

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
let count = 0;
for (const file of readdirSync(pagesDir).filter((f) => f.endsWith('.html'))) {
  const path = join(pagesDir, file);
  let html = readFileSync(path, 'utf8');
  const before = html;
  for (const [en, fr] of Object.entries(TEXT)) {
    html = html.replace(new RegExp('>\\s*' + esc(en) + '\\s*<', 'g'), '>' + fr + '<');
  }
  if (html !== before) { writeFileSync(path, html, 'utf8'); count++; console.log(`✓ ${file}`); }
}
console.log(`${count} pages (6e passe).`);
