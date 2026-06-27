/**
 * Terra Tontine — Comportements globaux de l'interface :
 *  - clic sur l'avatar de la barre supérieure → Configuration
 *  - icône Historique → menu déroulant (activité récente)
 *  - recherche → filtre le contenu de la page
 *  - Support → modale
 *  - data-action="goto-settings"
 */
(function () {
  const iconText = (btn) => btn.querySelector('.material-symbols-outlined')?.textContent.trim();
  const fmt = (v) =>
    new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'XAF', maximumFractionDigits: 0 }).format(Number(v) || 0);

  // ── Clics délégués (navigation + actions) ──
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-action="goto-settings"]')) { e.preventDefault(); window.location.href = 'settings.html'; return; }
    if (e.target.closest('header [data-bind="userAvatar"]')) { e.preventDefault(); window.location.href = 'settings.html'; return; }
    if (e.target.closest('[data-action="support"]')) { e.preventDefault(); openSupport(); return; }
  });

  // ── Dropdown générique ancré sous un bouton ──
  function dropdown(anchor, title, innerHtml) {
    document.getElementById('terra-dropdown')?.remove();
    const panel = document.createElement('div');
    panel.id = 'terra-dropdown';
    panel.className =
      'fixed z-50 w-80 max-h-96 overflow-y-auto bg-surface-container-lowest rounded-xl shadow-xl border border-outline-variant/30 p-2';
    const r = anchor.getBoundingClientRect();
    panel.style.top = `${r.bottom + 8}px`;
    panel.style.right = `${Math.max(8, window.innerWidth - r.right)}px`;
    panel.innerHTML = `<p class="px-3 py-2 text-sm font-bold border-b border-outline-variant/30">${title}</p><div>${innerHtml}</div>`;
    document.body.appendChild(panel);
    const close = (ev) => { if (!panel.contains(ev.target) && ev.target !== anchor) { panel.remove(); document.removeEventListener('click', close); } };
    setTimeout(() => document.addEventListener('click', close), 0);
    return panel;
  }

  // ── Historique (activité récente de l'utilisateur) ──
  async function openHistory(anchor) {
    const panel = dropdown(anchor, 'Activité récente', '<p class="text-xs text-on-surface-variant px-3 py-4 text-center">Chargement…</p>');
    try {
      const list = await window.TerraApi.get('/cycles/contributions/mine');
      const done = list.filter((c) => c.status === 'PAID' || c.status === 'LATE').sort((a, b) => new Date(b.paidDate || b.dueDate) - new Date(a.paidDate || a.dueDate));
      const box = panel.querySelector('div');
      box.innerHTML = done.length
        ? done.slice(0, 8).map((c) => `<div class="px-3 py-2 rounded-lg hover:bg-surface-container-low">
            <p class="text-sm font-medium">Cotisation payée — ${fmt(c.amount)}</p>
            <p class="text-xs text-on-surface-variant">${new Date(c.paidDate || c.dueDate).toLocaleDateString('fr-FR')}</p></div>`).join('')
        : '<p class="text-xs text-on-surface-variant px-3 py-6 text-center">Aucune activité récente.</p>';
    } catch (e) {
      panel.querySelector('div').innerHTML = '<p class="text-xs text-on-surface-variant px-3 py-6 text-center">Aucune activité récente.</p>';
    }
  }

  // ── Recherche : filtre le contenu de la page ──
  function wireSearch() {
    const input = document.querySelector('header input[type="text"], header input:not([type])');
    if (!input) return;
    const selectors = 'tbody tr, #posts-grid > *, #bid-list > *, #claims-list > *, #participants-list > *';
    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase();
      document.querySelectorAll(selectors).forEach((el) => {
        if (el.querySelector('[colspan]')) return; // ignore lignes "vide/chargement"
        el.style.display = !q || el.textContent.toLowerCase().includes(q) ? '' : 'none';
      });
    });
  }

  // ── Support (modale) ──
  function openSupport() {
    if (document.getElementById('terra-support-modal')) return;
    const o = document.createElement('div');
    o.id = 'terra-support-modal';
    o.className = 'fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4';
    o.innerHTML = `
      <div class="bg-surface-container-lowest rounded-xl shadow-xl w-full max-w-md p-6 space-y-4">
        <div class="flex items-center gap-3">
          <div class="p-2 bg-primary/10 rounded-lg text-primary"><span translate="no" class="material-symbols-outlined">support_agent</span></div>
          <h3 class="text-xl font-headline font-bold text-on-surface">Support Terra Tontine</h3>
        </div>
        <p class="text-sm text-on-surface-variant">Besoin d'aide ? Notre équipe vous répond sous 24 h.</p>
        <div class="space-y-2 text-sm">
          <p class="flex items-center gap-2"><span translate="no" class="material-symbols-outlined text-primary">mail</span> support@terratontine.cm</p>
          <p class="flex items-center gap-2"><span translate="no" class="material-symbols-outlined text-primary">call</span> +237 6 00 00 00 00</p>
        </div>
        <div class="flex justify-end"><button data-close class="px-5 py-2 rounded-xl font-bold bg-primary text-on-primary hover:opacity-90 active:scale-95">Fermer</button></div>
      </div>`;
    document.body.appendChild(o);
    const close = () => o.remove();
    o.addEventListener('click', (e) => { if (e.target === o || e.target.closest('[data-close]')) close(); });
  }

  document.addEventListener('DOMContentLoaded', () => {
    // Avatar topbar cliquable
    document.querySelectorAll('header [data-bind="userAvatar"]').forEach((img) => { img.style.cursor = 'pointer'; img.title = 'Mon compte'; });
    // Historique
    [...document.querySelectorAll('header button')].filter((b) => iconText(b) === 'history').forEach((b) =>
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); openHistory(b); }));
    wireSearch();
  });

  window.TerraActions = { openSupport };
})();
