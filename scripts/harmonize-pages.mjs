// Harmonise les pages : config Tailwind partagée + <terra-sidebar> + scripts communs.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pagesDir = join(__dirname, '..', 'frontend', 'pages');

// page -> clé active de la sidebar ('' = aucun surlignage)
const PAGES = {
  'dashboard.html': 'dashboard',
  'members.html': 'members',
  'cycle-detail.html': 'cycles',
  'reports.html': 'reports',
  'loans.html': 'loans',
  'auctions.html': 'auctions',
  'solidarity.html': 'solidarity',
  'community.html': 'community',
  'settings.html': 'settings',
  'profile.html': '',
};

const SHARED_HEAD =
  '<script src="../assets/js/tailwind-config.js"></script>';
const THEME_LINK =
  '<link rel="stylesheet" href="../assets/css/theme.css"/>';
const SHARED_SCRIPTS =
  '<script src="../assets/js/api/client.js"></script>\n' +
  '<script src="../assets/js/components/sidebar.js"></script>\n';

let count = 0;
for (const [file, activeKey] of Object.entries(PAGES)) {
  const path = join(pagesDir, file);
  let html = readFileSync(path, 'utf8');
  const before = html;

  // 1) Config Tailwind inline -> include partagé
  html = html.replace(
    /<script id="tailwind-config">[\s\S]*?<\/script>/i,
    SHARED_HEAD
  );

  // 2) theme.css (une seule fois) juste avant </head>
  if (!html.includes('assets/css/theme.css')) {
    html = html.replace(/<\/head>/i, `${THEME_LINK}\n</head>`);
  }

  // 3) <aside>…</aside> -> <terra-sidebar>
  html = html.replace(
    /<aside[\s\S]*?<\/aside>/i,
    `<terra-sidebar active="${activeKey}"></terra-sidebar>`
  );

  // 4) Scripts partagés avant le premier <script> inline (sinon avant </body>)
  if (/<script>\s/.test(html)) {
    html = html.replace(/<script>/i, `${SHARED_SCRIPTS}<script>`);
  } else {
    html = html.replace(/<\/body>/i, `${SHARED_SCRIPTS}</body>`);
  }

  if (html !== before) {
    writeFileSync(path, html, 'utf8');
    console.log(`✓ ${file.padEnd(18)} (active="${activeKey || '—'}")`);
    count++;
  } else {
    console.log(`• ${file.padEnd(18)} inchangé`);
  }
}
console.log(`\n${count} pages harmonisées.`);
