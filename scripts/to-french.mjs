// Met l'interface en français (langue source unique) avant d'ajouter le toggle FR/EN.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pagesDir = join(__dirname, '..', 'frontend', 'pages');

// Texte d'éléments : remplacé via >…<  (tolère les espaces autour)
const TEXT = {
  'Members': 'Membres',
  'Saving Cycles': "Cycles d'épargne",
  'Financial Reports': 'Rapports Financiers',
  'Recent Activity': 'Activité récente',
  'Savings Growth': "Croissance de l'épargne",
  'Active Cycles': 'Cycles actifs',
  'Next Beneficiary': 'Prochain bénéficiaire',
  'Upcoming Contribution': 'Prochaine cotisation',
  'Next Contribution': 'Prochaine cotisation',
  'Solidarity Fund': 'Caisse de Solidarité',
  'Reliability Score': 'Score de fiabilité',
  'Member Reliability Scores': 'Scores de fiabilité des membres',
  'Total Savings': 'Épargne totale',
  'Impact Score': "Score d'impact",
  'Edit Profile': 'Modifier le profil',
  'Share Profile': 'Partager le profil',
  'My Active Cycles': 'Mes cycles actifs',
  'View all': 'Tout voir',
  'View All': 'Tout voir',
  'Cycle Management': 'Gestion des cycles',
  'Penalty Rules': 'Règles de pénalité',
  'Contribution Amount': 'Montant de la cotisation',
  'Cycle Frequency': 'Fréquence du cycle',
  'Weekly': 'Hebdomadaire',
  'Bi-Weekly': 'Bimensuelle',
  'Monthly': 'Mensuelle',
  'Join Date': "Date d'inscription",
  'Status': 'Statut',
  'Member': 'Membre',
  'Violation': 'Infraction',
  'Amount': 'Montant',
  'Waive': 'Lever',
  'Paid': 'Payé',
  'Pending': 'En attente',
  'Late': 'En retard',
  'Annual Cycle Timeline': 'Chronologie annuelle du cycle',
  'Cycle Goal': 'Objectif du cycle',
  'Reserve Fund': 'Fonds de réserve',
  'Member Health': 'Santé des membres',
  'Settings': 'Configuration',
  'Download': 'Télécharger',
  'Download Contribution Schedule': "Télécharger l'échéancier",
  'New Payout': 'Nouveau versement',
  'Special Contribution': 'Contribution spéciale',
  'Payout Rotation Logic': 'Logique de rotation des versements',
  'Randomized Draw': 'Tirage aléatoire',
  'Seniority Based': 'Par ancienneté',
  'Emergency Priority Needs': "Besoins prioritaires d'urgence",
  'Fixed Sequential': 'Séquentiel fixe',
  'Active Penalty Log': 'Journal des sanctions actives',
  'Late Contribution': 'Cotisation en retard',
  'Meeting Absence': 'Absence aux réunions',
  'Early Withdrawal': 'Retrait anticipé',
  'Treasurer': 'Trésorier',
  'Manage community participants and track their contribution metrics.':
    'Gérez les participants et suivez leurs cotisations.',
  'Manage cycle parameters, contribution schedules, and penalty logic.':
    'Gérez les paramètres des cycles, les échéanciers et la logique de pénalités.',
  'Managing collective assistance and emergency support.':
    "Gestion de l'assistance collective et du soutien d'urgence.",
  'Onboard vetted community leaders to act as moderators for new saving cycles in your local region.':
    'Invitez des leaders communautaires de confiance comme modérateurs des nouveaux cycles de votre région.',
  'Our proprietary algorithm calculates trust based on contribution punctuality and cycle history. High scores unlock priority cycle slots.':
    "Notre algorithme calcule la confiance selon la ponctualité des cotisations et l'historique des cycles. Les scores élevés débloquent des places prioritaires.",
  'Invite Community Partners': 'Inviter des partenaires',
  'Manage partner invites': 'Gérer les invitations',
  'Learn more about scoring': 'En savoir plus sur le score',
  'Completed': 'Terminé',
  'In Progress': 'En cours',
  'Confirm': 'Confirmer',
};

// Placeholders d'inputs
const PLACEHOLDER = {
  'Search accounts, cycles...': 'Rechercher comptes, cycles…',
  'Search members or cycles...': 'Rechercher membres ou cycles…',
  'Search members or logs...': 'Rechercher membres ou journaux…',
  'Search members or transactions...': 'Rechercher membres ou transactions…',
  'Search members, cycles or transactions...': 'Rechercher membres, cycles ou transactions…',
  'Search transactions...': 'Rechercher des transactions…',
};

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

let count = 0;
for (const file of readdirSync(pagesDir).filter((f) => f.endsWith('.html'))) {
  const path = join(pagesDir, file);
  let html = readFileSync(path, 'utf8');
  const before = html;
  // Trier par longueur décroissante pour éviter les remplacements partiels
  for (const [en, fr] of Object.entries(TEXT).sort((a, b) => b[0].length - a[0].length)) {
    html = html.replace(new RegExp('>\\s*' + esc(en) + '\\s*<', 'g'), '>' + fr + '<');
  }
  for (const [en, fr] of Object.entries(PLACEHOLDER)) {
    html = html.replace(new RegExp('placeholder="' + esc(en) + '"', 'g'), 'placeholder="' + fr + '"');
  }
  if (html !== before) { writeFileSync(path, html, 'utf8'); count++; console.log(`✓ ${file}`); }
  else console.log(`• ${file}`);
}
console.log(`\n${count} pages francisées.`);
