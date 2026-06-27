import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pagesDir = join(__dirname, '..', 'frontend', 'pages');

let count = 0;
for (const file of readdirSync(pagesDir).filter((f) => f.endsWith('.html'))) {
  const path = join(pagesDir, file);
  let html = readFileSync(path, 'utf8');
  const before = html;

  // 1) jsPDF avant image-gen.js
  if (html.includes('assets/js/image-gen.js') && !html.includes('jspdf.umd.min.js')) {
    html = html.replace(
      '<script src="../assets/js/image-gen.js"></script>',
      '<script src="../assets/js/vendor/jspdf.umd.min.js"></script>\n<script src="../assets/js/image-gen.js"></script>',
    );
  }

  // 2) Retire les FAB assistants flottants (loans: support_agent, auctions: chat)
  html = html.replace(/<!--\s*FAB[\s\S]*?-->\s*/gi, '');
  html = html.replace(/<button class="fixed bottom-8 right-8[\s\S]*?<\/button>\s*/gi, '');

  // 3) Solidarité : "Adjust Rules" -> FR + action vers la config
  html = html.replace(
    '<button class="bg-surface text-tertiary px-8 py-3 rounded-full font-bold hover:bg-primary-fixed transition-colors">Adjust Rules</button>',
    '<button data-action="goto-settings" class="bg-surface text-tertiary px-8 py-3 rounded-full font-bold hover:bg-primary-fixed transition-colors">Ajuster les règles</button>',
  );

  // 4) cycle-detail : Collected (July)
  html = html.replace('>Collected (July)<', '>Collecté (juillet)<');

  // 5) Inclut ui-actions.js (comportements globaux) avant </body>
  if (!html.includes('assets/js/ui-actions.js')) {
    html = html.replace(/<\/body>/i, '<script src="../assets/js/ui-actions.js"></script>\n</body>');
  }

  if (html !== before) { writeFileSync(path, html, 'utf8'); count++; console.log(`✓ ${file}`); }
}
console.log(`\n${count} pages corrigées (HTML).`);
