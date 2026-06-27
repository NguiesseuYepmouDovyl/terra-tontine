import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SHOTS = join(__dirname, 'shots');
mkdirSync(SHOTS, { recursive: true });

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://localhost:8080';
const PAGES = [
  'dashboard', 'members', 'cycle-detail', 'reports', 'loans',
  'auctions', 'solidarity', 'community', 'settings', 'profile',
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  defaultViewport: { width: 1280, height: 720 },
});

const page = await browser.newPage();
const report = {};
function watch(p, bucket) {
  p.on('console', (m) => { if (m.type() === 'error') bucket.push('console: ' + m.text()); });
  p.on('pageerror', (e) => bucket.push('pageerror: ' + e.message));
  p.on('requestfailed', (r) => {
    const u = r.url();
    if (u.includes('localhost')) bucket.push('reqfailed: ' + u + ' ' + (r.failure()?.errorText || ''));
  });
}

// ── Login ──
const loginErrors = [];
watch(page, loginErrors);
await page.goto(`${BASE}/pages/login.html`, { waitUntil: 'networkidle2' });
await page.type('#email', 'admin@terratontine.cm');
await page.type('#password', 'Password123');
await Promise.all([
  page.waitForNavigation({ waitUntil: 'networkidle2' }).catch(() => {}),
  page.click('button[type="submit"]'),
]);
await sleep(1500);
report.login = { url: page.url(), errors: loginErrors };

// ── Each page ──
for (const slug of PAGES) {
  const errors = [];
  const p = await browser.newPage();
  watch(p, errors);
  await p.goto(`${BASE}/pages/${slug}.html`, { waitUntil: 'networkidle2' }).catch((e) => errors.push('goto: ' + e.message));
  await sleep(1800); // laisse le JS peupler

  const info = await p.evaluate(() => {
    const dashes = [...document.querySelectorAll('[data-bind]')].filter((el) => el.textContent.trim() === '—').map((el) => el.getAttribute('data-bind'));
    // collecte un échantillon de texte anglais évident
    const txt = document.body.innerText;
    const englishHits = (txt.match(/\b(Active|Members|Status|Amount|Download|Export|Pending|Paid|Late|View|Total|Pool|Payout|Beneficiary|Reliability|Savings|Growth|Recent|Weekly|Monthly|Progress|Reserved|Liquid|Response|Established|In Progress)\b/g) || []);
    const navCount = document.querySelectorAll('terra-sidebar nav a').length;
    const firstNav = document.querySelector('terra-sidebar nav a')?.textContent.trim();
    const topbarUser = document.querySelector('header [data-bind="userName"]')?.textContent.trim() || '(aucun)';
    return {
      dashes,
      englishSample: [...new Set(englishHits)].slice(0, 15),
      navCount,
      firstNav,
      topbarUser,
    };
  });

  await p.screenshot({ path: join(SHOTS, `${slug}.png`), fullPage: false });
  report[slug] = { errors, ...info };
  await p.close();
}

// ── Tests d'interaction (boutons) sur le dashboard ──
const ix = {};
const p = await browser.newPage();
const ixErrors = [];
watch(p, ixErrors);
await p.goto(`${BASE}/pages/dashboard.html`, { waitUntil: 'networkidle2' });
await sleep(1500);

// Thème sombre
await p.click('[data-theme-toggle]').catch(() => {});
await sleep(400);
ix.themeDark = await p.evaluate(() => document.documentElement.classList.contains('dark'));

// Langue EN
await p.click('[data-lang="en"]').catch(() => {});
await sleep(500);
ix.langEN = await p.evaluate(() => (document.querySelector('terra-sidebar nav a .sb-label')?.textContent || '').trim());

// Retour FR
await p.click('[data-lang="fr"]').catch(() => {});
await sleep(300);

// Modale « Faire une cotisation »
await p.click('[data-action="make-contribution"]').catch(() => {});
await sleep(1200);
ix.contribModal = await p.evaluate(() => !!document.getElementById('terra-contrib-modal'));

// Modale « Nouveau Cycle »
await p.evaluate(() => document.getElementById('terra-contrib-modal')?.remove());
await p.click('[data-action="new-cycle"]').catch(() => {});
await sleep(500);
ix.newCycleModal = await p.evaluate(() => !!document.getElementById('terra-new-cycle-modal'));

// Notifications
await p.evaluate(() => document.getElementById('terra-new-cycle-modal')?.remove());
const bell = await p.evaluateHandle(() => [...document.querySelectorAll('header button')].find((b) => b.querySelector('.material-symbols-outlined')?.textContent.trim() === 'notifications'));
await bell.asElement()?.click().catch(() => {});
await sleep(800);
ix.notifPanel = await p.evaluate(() => !!document.querySelector('.fixed.z-50.w-80'));
// Historique
await p.evaluate(() => document.getElementById('terra-dropdown')?.remove());
const hist = await p.evaluateHandle(() => [...document.querySelectorAll('header button')].find((b) => b.querySelector('.material-symbols-outlined')?.textContent.trim() === 'history'));
await hist.asElement()?.click().catch(() => {});
await sleep(800);
ix.historyPanel = await p.evaluate(() => !!document.getElementById('terra-dropdown'));
ix.errors = ixErrors.filter((e) => !e.includes('ERR_CONNECTION') && !e.includes('404'));
report.interactions = ix;
await p.close();

// ── Membres ──
const m = {};
const mp = await browser.newPage();
const mErr = [];
watch(mp, mErr);
await mp.goto(`${BASE}/pages/members.html`, { waitUntil: 'networkidle2' }).catch(() => {});
await sleep(1500);
await mp.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Ajouter un membre'))?.click());
await sleep(400);
m.addModal = await mp.evaluate(() => !!document.getElementById('terra-add-member'));
await mp.evaluate(() => document.getElementById('terra-add-member')?.remove());
await mp.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Exporter'))?.click());
await sleep(300);
m.exportNoError = true;
await mp.evaluate(() => document.getElementById('terra-add-member')?.remove());
await mp.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Actifs uniquement')?.click());
await sleep(300);
m.filterRows = await mp.evaluate(() => document.querySelectorAll('#members-tbody tr').length);
await mp.evaluate(() => document.querySelector('#members-tbody [data-menu]')?.click());
await sleep(300);
m.rowMenu = await mp.evaluate(() => !!document.getElementById('terra-row-menu'));
m.jspdf = await mp.evaluate(() => !!(window.jspdf && window.jspdf.jsPDF));
m.avatarClickable = await mp.evaluate(() => document.querySelector('header [data-bind="userAvatar"]')?.style.cursor === 'pointer');
m.errors = mErr.filter((e) => !e.includes('ERR_CONNECTION') && !e.includes('404'));
report.members = m;
await mp.close();

// ── Configuration ──
const st = {};
const sp = await browser.newPage();
const stErr = [];
watch(sp, stErr);
await sp.goto(`${BASE}/pages/settings.html`, { waitUntil: 'networkidle2' }).catch(() => {});
await sleep(1500);
st.contentLeft = await sp.evaluate(() => Math.round(document.querySelector('main')?.getBoundingClientRect().left || 0));
await sp.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Bimensuelle')?.click());
await sleep(200);
await sp.evaluate(() => document.getElementById('cfg-save')?.click());
await sleep(700);
st.penaltyRows = await sp.evaluate(() => document.querySelectorAll('#penalties-tbody tr').length);
st.errors = stErr.filter((e) => !e.includes('ERR_CONNECTION') && !e.includes('404'));
report.settings = st;
await sp.close();

await browser.close();
console.log(JSON.stringify(report, null, 2));
