// Découpe le fichier monolithique "TeraTontine Design.txt" en pages HTML individuelles.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const src = join(root, 'TeraTontine Design.txt');
const outDir = join(root, 'frontend', 'pages');

const raw = readFileSync(src, 'utf8');

// Chaque page = commentaire optionnel + <!DOCTYPE html> ... </body></html>
const re = /(<!--[^>]*Terra Tontine -->\s*)?<!DOCTYPE html>[\s\S]*?<\/body>\s*<\/html>/gi;
const matches = raw.match(re) || [];

// Ordre fixe des pages dans le fichier source
const slugs = [
  'dashboard',     // Tableau de Bord
  'members',       // Gestion des Membres
  'cycle-detail',  // Détail du Cycle
  'reports',       // Rapports et Transactions
  'loans',         // Prêts et Crédits
  'auctions',      // Enchères et Tirages
  'solidarity',    // Caisse de Secours & Solidarité
  'community',     // Vie Communautaire
  'settings',      // Configuration & Sanctions
  'login',         // Connexion
  'profile',       // Mon Profil
];

if (matches.length !== slugs.length) {
  console.error(`⚠️  Attendu ${slugs.length} pages, trouvé ${matches.length}.`);
}

matches.forEach((html, i) => {
  const slug = slugs[i] ?? `page-${i + 1}`;
  const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].trim() : '(sans titre)';
  writeFileSync(join(outDir, `${slug}.html`), html.trimStart() + '\n', 'utf8');
  console.log(`✓ ${slug.padEnd(14)} ← ${title}`);
});

console.log(`\n${matches.length} pages écrites dans frontend/pages/`);
