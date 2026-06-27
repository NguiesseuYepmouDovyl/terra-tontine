/**
 * Terra Tontine — Page Rapports & Transactions.
 * Synthèse via /reports/summary et grand livre via /reports/transactions.
 * Réservé ADMIN/TRESORIER (403 → message).
 */
(function () {
  const TYPES = {
    CONTRIBUTION: { label: 'Cotisation', inflow: true },
    PAYOUT: { label: 'Versement', inflow: false },
    LOAN_DISBURSEMENT: { label: 'Décaissement prêt', inflow: false },
    LOAN_REPAYMENT: { label: 'Remboursement', inflow: true },
    PENALTY: { label: 'Pénalité', inflow: true },
    SOLIDARITY_IN: { label: 'Solidarité (entrée)', inflow: true },
    SOLIDARITY_OUT: { label: 'Aide solidarité', inflow: false },
    AUCTION_PAYMENT: { label: 'Enchère', inflow: true },
  };

  const fmt = (v) =>
    new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'XAF', maximumFractionDigits: 0 }).format(Number(v) || 0);
  const $ = (id) => document.getElementById(id);
  const esc = (v) => window.TerraUtil.esc(v);
  const bindData = (k, v) => document.querySelectorAll(`[data-bind="${k}"]`).forEach((el) => (el.textContent = v));
  const INFLOW_TYPES = ['CONTRIBUTION', 'LOAN_REPAYMENT', 'PENALTY', 'SOLIDARITY_IN', 'AUCTION_PAYMENT'];
  const initials = (f, l) => `${(f || '?')[0]}${(l || '')[0] || ''}`.toUpperCase();

  function txRow(tx) {
    const meta = TYPES[tx.type] || { label: tx.type, inflow: true };
    const u = tx.user;
    const name = u ? `${esc(u.firstName)} ${esc(u.lastName)}` : 'Système';
    const date = new Date(tx.createdAt);
    const sign = meta.inflow ? '+' : '−';
    const color = meta.inflow ? 'text-primary' : 'text-error';
    return `
      <tr class="hover:bg-surface-container-lowest transition-colors group">
        <td class="px-6 py-4">
          <div class="text-sm font-bold text-on-surface">${date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
          <div class="text-[10px] text-on-surface-variant">${date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</div>
        </td>
        <td class="px-6 py-4">
          <div class="flex items-center gap-2">
            <div class="w-2 h-2 rounded-full ${meta.inflow ? 'bg-primary' : 'bg-error'}"></div>
            <span class="text-sm font-semibold">${meta.label}</span>
          </div>
        </td>
        <td class="px-6 py-4">
          <div class="flex items-center gap-3">
            <div class="w-8 h-8 rounded-full bg-secondary-fixed-dim flex items-center justify-center text-xs font-bold text-on-secondary-container">${u ? initials(u.firstName, u.lastName) : 'SY'}</div>
            <span class="text-sm font-medium">${name}</span>
          </div>
        </td>
        <td class="px-6 py-4"><span class="text-sm font-bold ${color}">${sign}${fmt(tx.amount)}</span></td>
        <td class="px-6 py-4"><span class="px-2 py-1 bg-primary-fixed text-on-primary-fixed-variant text-[10px] font-bold rounded-full">VALIDÉ</span></td>
        <td class="px-6 py-4">
          <button data-receipt data-rc-type="${meta.label}" data-rc-amount="${fmt(tx.amount)}" data-rc-name="${name}" data-rc-date="${date.toLocaleString('fr-FR')}" class="text-on-surface-variant hover:text-primary transition-colors flex items-center gap-1">
            <span translate="no" class="material-symbols-outlined text-lg">download</span>
            <span class="text-xs font-bold">Reçu</span>
          </button>
        </td>
      </tr>`;
  }

  function wireReceipts(scope) {
    scope.querySelectorAll('[data-receipt]').forEach((btn) =>
      btn.addEventListener('click', () => {
        window.TerraImage?.receipt({
          title: 'Reçu de transaction',
          subtitle: btn.dataset.rcType,
          rows: [
            { label: 'Membre', value: btn.dataset.rcName },
            { label: 'Montant', value: btn.dataset.rcAmount },
            { label: 'Date', value: btn.dataset.rcDate },
          ],
          filename: 'recu-transaction.png',
        });
      }),
    );
  }

  document.addEventListener('DOMContentLoaded', async () => {
    try {
      await window.TerraApi.me();
    } catch (e) {
      return;
    }

    const tbody = $('ledger-tbody');
    let ledgerItems = [];
    let summaryData = null;

    // Export du rapport (données) en PDF — pas la page
    document.querySelectorAll('[data-action="export-report"]').forEach((b) => {
      b.dataset.wired = '1';
      b.addEventListener('click', () => {
        if (!ledgerItems.length || !window.TerraImage) { window.TerraUI?.toast('Aucune donnée à exporter.'); return; }
        const rows = ledgerItems.map((t) => {
          const meta = TYPES[t.type] || { label: t.type, inflow: true };
          const u = t.user;
          return [
            new Date(t.createdAt).toLocaleDateString('fr-FR'),
            meta.label,
            u ? `${u.firstName} ${u.lastName}` : 'Système',
            (meta.inflow ? '+' : '−') + fmt(t.amount),
          ];
        });
        if (summaryData) {
          rows.push(['', '', 'SOLDE NET', fmt(summaryData.balance)]);
        }
        window.TerraImage.table({
          title: 'Rapport financier — Terra Tontine',
          columns: ['Date', 'Type', 'Membre', 'Montant'],
          rows,
          filename: 'rapport-financier-terra-tontine.pdf',
        });
      });
    });

    try {
      const summary = await window.TerraApi.get('/reports/summary');
      summaryData = summary;
      if ($('rep-inflow')) $('rep-inflow').textContent = fmt(summary.inflow);
      if ($('rep-outflow')) $('rep-outflow').textContent = fmt(summary.outflow);
      if ($('rep-balance')) $('rep-balance').textContent = fmt(summary.balance);
      let inCount = 0;
      let outCount = 0;
      (summary.byType || []).forEach((g) => { if (INFLOW_TYPES.includes(g.type)) inCount += g.count; else outCount += g.count; });
      bindData('inflowCount', `${inCount} entrée${inCount > 1 ? 's' : ''}`);
      bindData('outflowCount', `${outCount} sortie${outCount > 1 ? 's' : ''}`);

      const ledger = await window.TerraApi.get('/reports/transactions?pageSize=50');
      ledgerItems = ledger.items;
      if (tbody) {
        tbody.innerHTML = ledger.items.length
          ? ledger.items.map(txRow).join('')
          : '<tr><td colspan="6" class="px-6 py-10 text-center text-on-surface-variant">Aucune transaction.</td></tr>';
        wireReceipts(tbody);
      }
    } catch (e) {
      const msg = e.status === 403 ? 'Accès réservé aux trésoriers et administrateurs.' : 'Échec du chargement.';
      if (tbody) tbody.innerHTML = `<tr><td colspan="6" class="px-6 py-10 text-center text-on-surface-variant">${msg}</td></tr>`;
      ['rep-inflow', 'rep-outflow', 'rep-balance'].forEach((id) => { if ($(id)) $(id).textContent = '—'; });
    }
  });
})();
