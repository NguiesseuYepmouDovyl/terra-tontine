import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const path = join(__dirname, '..', 'frontend', 'pages', 'login.html');
let html = readFileSync(path, 'utf8');

html = html.replace(
  /<script id="tailwind-config">[\s\S]*?<\/script>/i,
  '<script src="../assets/js/tailwind-config.js"></script>'
);
if (!html.includes('assets/css/theme.css')) {
  html = html.replace(/<\/head>/i, '<link rel="stylesheet" href="../assets/css/theme.css"/>\n</head>');
}
const includes =
  '<script src="../assets/js/api/client.js"></script>\n' +
  '<script src="../assets/js/pages/login.js"></script>\n';
html = html.replace(/<script>/i, includes + '<script>');

writeFileSync(path, html, 'utf8');
console.log('✓ login.html harmonisée');
