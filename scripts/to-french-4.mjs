// 4e passe : francisation exhaustive (libellés, badges, sous-titres, phrases).
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pagesDir = join(__dirname, '..', 'frontend', 'pages');

const TEXT = {
  // Dashboard
  ALL: 'TOUT', '1Y': '1 an',
  'Your Active Cycles': 'Vos cycles actifs',
  'Home Improvement Pool': 'Cagnotte travaux',
  'Sofia Rodriguez • Seedlings Cycle': 'Sofia Rodriguez • Cycle Semis',
  'Turn: 2 of 8': 'Tour : 2 sur 8', 'Turn: 5 of 12': 'Tour : 5 sur 12',
  // Cycle detail
  '+5% from previous cycle': '+5 % vs cycle précédent',
  '98% on-time payment rate': '98 % de paiements à temps',
  'Tier: Contributor': 'Niveau : Contributeur', 'Total Payout': 'Versement total',
  // Members
  '1 Active': '1 actif', '2 Active': '2 actifs', '3 Active': '3 actifs',
  '4 Active': '4 actifs', '5 Active': '5 actifs', Active: 'Actif', Export: 'Exporter',
  // Profile
  '3 Active Pools': '3 cagnottes actives', 'Agri-Collective Fund': 'Fonds agricole',
  ESTABLISHED: 'ÉTABLI', 'IN PROGRESS': 'EN COURS', 'Family Support Pool': 'Cagnotte familiale',
  'First to contribute in 10 cycles': 'Premier à cotiser sur 10 cycles',
  'Next: Global Giver': 'Suivant : Donateur mondial', 'Perfect Payer': 'Payeur parfait',
  'Pool Progress': 'Progression de la cagnotte', 'Recent History': 'Historique récent',
  'Refer a neighbor and earn impact points.': "Parrainez un voisin et gagnez des points d'impact.",
  'Vouched for 5+ new members': 'A parrainé 5+ nouveaux membres',
  '24 months of on-time payments': '24 mois de paiements à temps',
  'Financial Badges': 'Badges financiers', 'Top 5% of Community': 'Top 5 % de la communauté',
  'Community Pillar': 'Pilier communautaire',
  // Reports
  'Cycle #11: Winter 2023': 'Cycle #11 : Hiver 2023',
  'Cycle #12: Spring 2024': 'Cycle #12 : Printemps 2024',
  'Showing 1 to 4 of 258 entries': 'Affichage de 1 à 4 sur 258',
  View: 'Voir', 'Audit Trail': "Piste d'audit",
  // Settings
  '3.2 Days': '3,2 jours', 'Admin Board': 'Conseil Admin', 'Main Treasurer': 'Trésorier principal',
  'Avg. Response Time': 'Temps de réponse moy.', 'Confirm Waiver': 'Confirmer la levée',
  'Total Penalties Collected': 'Total des pénalités',
  'Penalty Waiver Policy': 'Politique de levée des sanctions',
  'Daily interest applied after 24h': 'Intérêt journalier appliqué après 24h',
  'Flat fee per missed session': 'Frais fixe par séance manquée',
  'Restricted by default': 'Restreint par défaut', 'Dec 15th': '15 déc.',
  'Sanctions can only be waived by a board majority vote for verified personal emergencies or technical banking delays. All waivers are recorded in the permanent ledger for transparency.':
    'Les sanctions ne peuvent être levées que par un vote majoritaire du conseil pour des urgences personnelles vérifiées ou des retards techniques. Toutes les levées sont consignées au registre permanent pour la transparence.',
  // Solidarity
  '15 contributors this week': '15 contributeurs cette semaine',
  'Recent Solidarity Payouts': 'Versements solidaires récents',
  'Recurring monthly pool': 'Cagnotte mensuelle récurrente',
  'Bereavement Support': 'Soutien deuil', 'Housing Emergency Pot': 'Cagnotte logement',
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
console.log(`\n${count} pages (4e passe).`);
