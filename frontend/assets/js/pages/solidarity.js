/**
 * Terra Tontine — Page Caisse de Solidarité.
 * Solde via /solidarity/fund (tous) et demandes via /solidarity/claims (ADMIN/TRESORIER).
 */
(function () {
  const AID_STATUS = {
    REQUESTED: { label: 'En attente', cls: 'bg-tertiary/10 text-tertiary' },
    APPROVED: { label: 'Approuvée', cls: 'bg-secondary-container text-on-secondary-container' },
    PAID: { label: 'Versée', cls: 'bg-primary/10 text-primary' },
    REJECTED: { label: 'Rejetée', cls: 'bg-error/10 text-error' },
  };

  const fmt = (v) =>
    new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'XAF', maximumFractionDigits: 0 }).format(Number(v) || 0);
  const $ = (id) => document.getElementById(id);
  const esc = (v) => window.TerraUtil.esc(v);
  const bindData = (k, v) => document.querySelectorAll(`[data-bind="${k}"]`).forEach((el) => (el.textContent = v));

  // Métriques d'impact réelles (depuis les demandes d'aide).
  function renderImpact(claims) {
    const approved = claims.filter((c) => c.status === 'APPROVED' || c.status === 'PAID');
    const distributed = claims.filter((c) => c.status === 'PAID').reduce((s, c) => s + Number(c.amount), 0);
    bindData('aidCount', `${claims.length} demande${claims.length > 1 ? 's' : ''}`);
    bindData('aidApproved', `${approved.length} accordée${approved.length > 1 ? 's' : ''}`);
    bindData('aidDistributed', fmt(distributed));
    const ratio = claims.length ? Math.round((approved.length / claims.length) * 100) : 0;
    bindData('impactScore', (ratio / 10).toFixed(1));
    const bar = $('impact-bar');
    if (bar) bar.style.width = `${ratio}%`;
  }

  function claimRow(c) {
    const s = AID_STATUS[c.status] || AID_STATUS.REQUESTED;
    const u = c.user || {};
    return `
      <div class="p-4 bg-surface rounded-xl border border-outline-variant/30 flex items-center justify-between gap-4">
        <div class="min-w-0">
          <p class="font-bold truncate">${esc(u.firstName) || 'Membre'} ${esc(u.lastName)}</p>
          <p class="text-xs text-on-surface-variant truncate">${esc(c.reason)}</p>
        </div>
        <div class="text-right shrink-0">
          <p class="font-bold">${fmt(c.amount)}</p>
          <span class="px-2 py-0.5 ${s.cls} rounded-full text-[10px] font-bold">${s.label}</span>
        </div>
      </div>`;
  }

  const INPUT = 'w-full bg-surface-container-low border-outline-variant/30 rounded-xl py-2.5 px-3 focus:ring-primary focus:border-primary';

  function modal(title, fieldsHtml, onSubmit) {
    const overlay = document.createElement('div');
    overlay.className = 'fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4';
    overlay.innerHTML = `
      <div class="bg-surface-container-lowest rounded-xl shadow-xl w-full max-w-md p-6 space-y-4">
        <h3 class="text-xl font-headline font-bold text-on-surface">${title}</h3>
        <form class="space-y-3">
          ${fieldsHtml}
          <p data-error class="hidden text-sm text-on-error-container bg-error-container rounded-lg px-3 py-2"></p>
          <div class="flex justify-end gap-2">
            <button type="button" data-cancel class="px-4 py-2 rounded-xl font-bold text-on-surface-variant hover:bg-surface-container-high">Annuler</button>
            <button type="submit" class="px-5 py-2 rounded-xl font-bold bg-primary text-on-primary hover:opacity-90 active:scale-95">Valider</button>
          </div>
        </form>
      </div>`;
    document.body.appendChild(overlay);
    const close = () => overlay.remove();
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    overlay.querySelector('[data-cancel]').addEventListener('click', close);
    overlay.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = overlay.querySelector('[data-error]');
      const btn = e.target.querySelector('button[type="submit"]');
      btn.disabled = true;
      try { await onSubmit(new FormData(e.target)); close(); }
      catch (e2) {
        err.textContent = e2.status === 403 ? 'Action réservée aux trésoriers/administrateurs.' : (e2.message || 'Échec.');
        err.classList.remove('hidden');
        btn.disabled = false;
      }
    });
  }

  async function loadFund() {
    try {
      const fund = await window.TerraApi.get('/solidarity/fund');
      if ($('fund-balance')) $('fund-balance').textContent = fmt(fund.balance);
    } catch (e) {
      if ($('fund-balance')) $('fund-balance').textContent = '—';
    }
  }

  // Tableau « Distributions récentes » : aides approuvées/versées.
  function renderDistributions(claims) {
    const tb = $('distributions-tbody');
    if (!tb) return;
    const done = claims
      .filter((c) => c.status === 'PAID' || c.status === 'APPROVED')
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    if (!done.length) {
      tb.innerHTML = '<tr><td colspan="4" class="py-6 text-center text-on-surface-variant text-sm">Aucune distribution pour le moment.</td></tr>';
      return;
    }
    tb.innerHTML = done
      .map((c) => {
        const u = c.user || {};
        const date = new Date(c.createdAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
        const cls = c.status === 'PAID' ? 'bg-primary/10 text-primary' : 'bg-secondary-container text-on-secondary-container';
        return `
          <tr class="border-b border-outline-variant/10 hover:bg-surface-container-high/50 transition-colors group">
            <td class="py-4"><span class="font-bold">${esc(u.firstName) || 'Membre'} ${esc(u.lastName)}</span></td>
            <td class="py-4"><span class="px-2 py-0.5 rounded-full ${cls} text-[10px] font-bold uppercase">${esc(c.reason)}</span></td>
            <td class="py-4 text-on-surface-variant">${date}</td>
            <td class="py-4 text-right font-headline font-bold">${fmt(c.amount)}</td>
          </tr>`;
      })
      .join('');
  }

  async function loadClaims() {
    const list = $('claims-list');
    try {
      const claims = await window.TerraApi.get('/solidarity/claims');
      if (list) {
        list.innerHTML = claims.length
          ? claims.map(claimRow).join('')
          : '<p class="text-center text-on-surface-variant py-6">Aucune demande d\'aide.</p>';
      }
      renderDistributions(claims);
      renderImpact(claims);
    } catch (e) {
      const msg = e.status === 403
        ? "Les demandes d'aide sont visibles par les trésoriers et administrateurs."
        : 'Échec du chargement.';
      if (list) list.innerHTML = `<p class="text-center text-on-surface-variant py-6">${msg}</p>`;
      const tb = $('distributions-tbody');
      if (tb) {
        tb.innerHTML = `<tr><td colspan="4" class="py-6 text-center text-on-surface-variant text-sm">${e.status === 403 ? 'Réservé aux trésoriers et administrateurs.' : 'Échec du chargement.'}</td></tr>`;
      }
      ['aidCount', 'aidApproved', 'aidDistributed', 'impactScore'].forEach((k) => bindData(k, '—'));
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    try {
      await window.TerraApi.me();
    } catch (e) {
      return;
    }
    await loadFund();
    await loadClaims();

    // Compteur de membres de la communauté (badge).
    window.TerraApi.get('/reports/dashboard')
      .then((s) => { const el = $('solidarity-members'); if (el) el.textContent = `+${s.members}`; })
      .catch(() => {});

    // Abonder la caisse (Trésorier/Admin)
    document.querySelector('[data-action="contribute"]')?.addEventListener('click', () => {
      modal('Abonder la caisse', `<input name="amount" type="number" min="1" required placeholder="Montant (FCFA)" class="${INPUT}"/>`,
        async (fd) => {
          await window.TerraApi.post('/solidarity/fund/contribute', { amount: Number(fd.get('amount')) });
          await loadFund();
          window.TerraUI?.toast('Caisse abondée.');
        });
    });

    // Demander une aide (tout membre)
    document.querySelector('[data-action="request-aid"]')?.addEventListener('click', () => {
      modal('Demander une aide',
        `<input name="amount" type="number" min="1" required placeholder="Montant (FCFA)" class="${INPUT}"/>
         <textarea name="reason" rows="3" required placeholder="Motif de la demande" class="${INPUT}"></textarea>`,
        async (fd) => {
          await window.TerraApi.post('/solidarity/claims', { amount: Number(fd.get('amount')), reason: fd.get('reason') });
          await loadClaims();
          window.TerraUI?.toast('Demande envoyée.');
        });
    });
  });
})();
