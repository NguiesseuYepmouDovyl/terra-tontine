// 3e passe : derniers textes décoratifs (certains contiennent &amp; ou des % échappés).
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pagesDir = join(__dirname, '..', 'frontend', 'pages');

const TEXT = {
  'Financial Ledger': 'Grand Livre Financier',
  'Export PDF': 'Exporter PDF',
  'Print Report': 'Imprimer le rapport',
  'NEXT PAYOUT': 'PROCHAIN VERSEMENT',
  'Filters:': 'Filtres :',
  'Due in 2 days': 'Échéance dans 2 jours',
  '+12% from last cycle': '+12 % vs dernier cycle',
  '+12.5% vs last month': '+12,5 % vs mois dernier',
  '92% of targets met': '92 % des objectifs atteints',
  'Secure &amp; Locked': 'Sécurisé &amp; verrouillé',
  '24 Families': '24 familles',
  '12 Events': '12 événements',
  'Calculated based on payout speed and member reach.':
    'Calculé selon la rapidité des versements et la portée auprès des membres.',
  'Financials': 'Finances',
  'Cycle: Harvest 2024': 'Cycle : Récolte 2024',
  'Member since Jan 2022': 'Membre depuis janv. 2022',
  'Scheduled for Friday, Oct 27': 'Prévu pour vendredi 27',
  'Active Members': 'Membres actifs',
  'Total Pool': 'Pot total',
  'All Time': 'Depuis le début',
  'This Month': 'Ce mois',
  'This Week': 'Cette semaine',
  'Date Range': 'Période',
  'Receipt': 'Reçu',
  'Trust Score': 'Score de Confiance',
  'Apply': 'Appliquer',
  'Reset': 'Réinitialiser',
  'Save Changes': 'Enregistrer',
  'Cancel': 'Annuler',
};

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
let count = 0;
for (const file of readdirSync(pagesDir).filter((f) => f.endsWith('.html'))) {
  const path = join(pagesDir, file);
  let html = readFileSync(path, 'utf8');
  const before = html;
  for (const [en, fr] of Object.entries(TEXT).sort((a, b) => b[0].length - a[0].length)) {
    html = html.replace(new RegExp('>\\s*' + esc(en) + '\\s*<', 'g'), '>' + fr + '<');
  }
  if (html !== before) { writeFileSync(path, html, 'utf8'); count++; console.log(`✓ ${file}`); }
}
console.log(`\n${count} pages (3e passe).`);
