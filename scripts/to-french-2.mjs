// 2e passe de francisation : libellés de cartes restants.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pagesDir = join(__dirname, '..', 'frontend', 'pages');

const TEXT = {
  'Active Only': 'Actifs uniquement', 'Active Sanctions': 'Sanctions actives',
  'All Cycles': 'Tous les cycles', 'All Members': 'Tous les membres',
  'Avg. Reliability': 'Fiabilité moy.', 'Beneficiary': 'Bénéficiaire',
  'Bereavement Support': 'Soutien deuil', 'Births Assisted': 'Naissances aidées',
  'Clear all filters': 'Effacer les filtres', 'Community Education Fund': 'Fonds éducation',
  'Community Growth': 'Croissance communautaire', 'Community Pillar': 'Pilier communautaire',
  'Contribution Received': 'Cotisation reçue', 'Create a New Solidarity Cause': 'Créer une cause solidaire',
  'Detailed overview of all organizational capital movements.':
    'Vue détaillée de tous les mouvements de capitaux.',
  'Download Statement (PDF)': 'Télécharger le relevé', 'Emergency Liquid': "Liquidités d'urgence",
  'Emergency Relief': "Secours d'urgence", 'Funded: 85%': 'Financé : 85 %',
  'High Reliability': 'Haute fiabilité', 'Housing Emergency Pot': 'Cagnotte logement',
  'Late Payout': 'Versement en retard', 'Late (2 days)': 'En retard (2 j)',
  'Main Treasurer': 'Trésorier principal', 'Month 5 of 12': 'Mois 5 sur 12',
  'New Joins': 'Nouvelles adhésions', 'New Member Joined': 'Nouveau membre',
  'Next Audit': 'Prochain audit', 'Next due in 4 days': 'Échéance dans 4 jours',
  'Payout': 'Versement', 'Payout Completed': 'Versement effectué',
  'Pending and resolved sanctions for current cycle.': 'Sanctions en attente et résolues du cycle.',
  'Pending Invites': 'Invitations en attente', 'Profile Details': 'Détails du profil',
  'Support Ceremonies': 'Cérémonies', 'Social Impact Score': "Score d'impact social",
  'Allocated (Reserved)': 'Alloué (réservé)', 'Recent Activity': 'Activité récente',
  'this year': 'cette année', 'this month': 'ce mois',
  'Build a Brighter Collective Future': 'Bâtissons un avenir collectif',
  'Audit Trail': "Piste d'audit", 'Member Directory': 'Annuaire des membres',
  'Members Directory': 'Annuaire des membres', 'Total Members': 'Total membres',
  'Reliability Trend': 'Tendance fiabilité', 'Onboarding': 'Intégration',
  'Next Payout': 'Prochain versement', 'Current Cycle': 'Cycle actuel',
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
console.log(`\n${count} pages (2e passe).`);
