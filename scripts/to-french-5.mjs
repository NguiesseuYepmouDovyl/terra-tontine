// 5e passe : derniers libellés statiques anglais repérés par captures e2e.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pagesDir = join(__dirname, '..', 'frontend', 'pages');

const TEXT = {
  'CURRENT': 'ACTUEL', 'July Beneficiary': 'Bénéficiaire de juillet',
  'July Contributions': 'Cotisations de juillet', '2 hours ago': 'Il y a 2 h', 'Yesterday': 'Hier',
  'Add Member': 'Ajouter un membre', 'Across 3 geographical regions': 'Réparti sur 3 régions',
  'Review applications': 'Voir les demandes', 'Filters': 'Filtres', 'Solidarity Network': 'Réseau solidaire',
  'Current total pool: 6,000 FCFA per cycle (12 members)': 'Pot total : 6 000 FCFA par cycle (12 membres)',
  '4.2 FCFAk Distributed': '4,2k FCFA distribués', 'Births': 'Naissances', 'Bereavement': 'Deuil',
  'Reason': 'Motif', 'REASON': 'MOTIF', 'Wedding Gift': 'Cadeau de mariage', 'WEDDING GIFT': 'CADEAU DE MARIAGE',
  'View': 'Voir', 'Total Payout': 'Versement total',
  'APR': 'AVR', 'MAY': 'MAI', 'AUG': 'AOÛ', 'DEC': 'DÉC',
  'May': 'Mai', 'Aug': 'Août', 'Apr': 'Avr',
};
const PLACEHOLDER = { 'Date Range': 'Période' };

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
let count = 0;
for (const file of readdirSync(pagesDir).filter((f) => f.endsWith('.html'))) {
  const path = join(pagesDir, file);
  let html = readFileSync(path, 'utf8');
  const before = html;
  for (const [en, fr] of Object.entries(TEXT).sort((a, b) => b[0].length - a[0].length)) {
    html = html.replace(new RegExp('>\\s*' + esc(en) + '\\s*<', 'g'), '>' + fr + '<');
  }
  for (const [en, fr] of Object.entries(PLACEHOLDER)) {
    html = html.replace(new RegExp('placeholder="' + esc(en) + '"', 'g'), 'placeholder="' + fr + '"');
  }
  if (html !== before) { writeFileSync(path, html, 'utf8'); count++; console.log(`✓ ${file}`); }
}
console.log(`\n${count} pages (5e passe).`);
