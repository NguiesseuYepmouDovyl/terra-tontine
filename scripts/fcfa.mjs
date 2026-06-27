// Remplace les symboles monétaires statiques ($ et €) des maquettes par FCFA.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pagesDir = join(__dirname, '..', 'frontend', 'pages');

function toFcfa(html) {
  let out = html;
  // € suffixe : "4 500 €", "150 €"
  out = out.replace(/(\d[\d.\s,]*\d|\d)\s?€/g, '$1 FCFA');
  // € préfixe : "€ 14,850.00", "€14,250.00"
  out = out.replace(/€\s?(\d[\d.\s,]*\d|\d)/g, '$1 FCFA');
  // $ préfixe : "$124,580.00", "$1,200"
  out = out.replace(/\$\s?(\d[\d.,]*\d|\d)/g, '$1 FCFA');
  // Nettoie les décimales .00 / ,00 restantes devant FCFA
  out = out.replace(/(\d)[.,]00(\s?FCFA)/g, '$1$2');
  return out;
}

let count = 0;
for (const file of readdirSync(pagesDir).filter((f) => f.endsWith('.html'))) {
  const path = join(pagesDir, file);
  const html = readFileSync(path, 'utf8');
  const next = toFcfa(html);
  if (next !== html) { writeFileSync(path, next, 'utf8'); count++; console.log(`✓ ${file}`); }
  else console.log(`• ${file} (aucun symbole)`);
}
console.log(`\n${count} pages converties en FCFA.`);
