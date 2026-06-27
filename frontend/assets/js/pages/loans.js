/**
 * Terra Tontine — Page Prêts & Crédits.
 * - Simulateur d'amortissement en direct via /loans/preview
 * - Soumission d'une demande via POST /loans
 * - Jauge de score de confiance (réutilise le score de fiabilité)
 * - Liste des prêts de l'utilisateur via /loans
 */
(function () {
  const COMMUNITY_RATE = 4.5; // taux communautaire affiché par l'UI
  const GAUGE_CIRCUMFERENCE = 364.4; // 2π·58 (cf. SVG)

  const STATUS = {
    PENDING: { label: 'En attente', cls: 'bg-tertiary-container text-on-tertiary-container' },
    APPROVED: { label: 'Approuvé', cls: 'bg-secondary-container text-on-secondary-container' },
    ACTIVE: { label: 'En cours', cls: 'bg-secondary-container text-on-secondary-container' },
    REPAID: { label: 'Soldé', cls: 'bg-primary/15 text-primary' },
    DEFAULTED: { label: 'En défaut', cls: 'bg-error-container text-on-error-container' },
    REJECTED: { label: 'Rejeté', cls: 'bg-surface-container-highest text-on-surface-variant' },
  };

  const fmt = (v) =>
    new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'XAF', maximumFractionDigits: 0 }).format(Number(v) || 0);

  const bind = (k, v) => document.querySelectorAll(`[data-bind="${k}"]`).forEach((el) => (el.textContent = v));

  const $ = (id) => document.getElementById(id);

  function trustLabel(score) {
    if (score >= 90) return 'Excellent';
    if (score >= 75) return 'Bon';
    if (score >= 50) return 'Moyen';
    return 'Fragile';
  }

  function renderGauge(score) {
    bind('trustScore', score);
    bind('trustLabel', trustLabel(score));
    const gauge = $('trust-gauge');
    if (gauge) gauge.setAttribute('stroke-dashoffset', String(GAUGE_CIRCUMFERENCE * (1 - score / 100)));
  }

  // ── Simulateur ──
  let debounce;
  async function runPreview() {
    const principal = parseFloat($('loan-amount')?.value) || 0;
    const termMonths = parseInt($('loan-term')?.value, 10) || 12;
    if ($('calc-rate')) $('calc-rate').textContent = `${COMMUNITY_RATE}%`;
    if (principal < 1) {
      if ($('calc-monthly')) $('calc-monthly').textContent = '—';
      return;
    }
    try {
      const r = await window.TerraApi.post('/loans/preview', {
        principal,
        interestRate: COMMUNITY_RATE,
        termMonths,
      });
      if ($('calc-monthly')) $('calc-monthly').textContent = fmt(r.monthlyPayment);
      const total = Number(r.totalRepayment) || principal;
      const interestPct = Math.round((Number(r.totalInterest) / total) * 100);
      const capitalPct = 100 - interestPct;
      if ($('bar-capital')) $('bar-capital').style.width = `${capitalPct}%`;
      if ($('bar-interest')) $('bar-interest').style.width = `${interestPct}%`;
      bind('pctCapital', `${capitalPct}%`);
      bind('pctInterest', `${interestPct}%`);
    } catch (e) {
      if ($('calc-monthly')) $('calc-monthly').textContent = '—';
    }
  }

  // ── Liste des prêts ──
  function loanRow(loan) {
    const s = STATUS[loan.status] || STATUS.PENDING;
    const shortId = loan.id.slice(0, 4).toUpperCase();
    const repaid = loan.status === 'REPAID';
    const due = new Date(loan.createdAt);
    due.setMonth(due.getMonth() + loan.termMonths);
    return `
      <tr class="border-b border-outline-variant/10 hover:bg-surface-container-low transition-colors">
        <td class="py-4 px-2 font-bold text-primary">#TT-${shortId}</td>
        <td class="py-4 px-2">${fmt(loan.principal)}</td>
        <td class="py-4 px-2 font-bold">${repaid ? fmt(0) : fmt(loan.principal)}</td>
        <td class="py-4 px-2 w-32">
          <div class="h-1.5 bg-surface-container-highest rounded-full overflow-hidden">
            <div class="h-full bg-primary" style="width: ${repaid ? 100 : 0}%"></div>
          </div>
        </td>
        <td class="py-4 px-2">${due.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
        <td class="py-4 px-2"><span class="${s.cls} px-2 py-1 rounded text-xs font-bold">${s.label}</span></td>
      </tr>`;
  }

  async function loadLoans() {
    const tbody = $('loans-tbody');
    let loans = [];
    try {
      loans = await window.TerraApi.get('/loans');
    } catch (e) {
      if (tbody) tbody.innerHTML = '<tr><td colspan="6" class="py-8 text-center text-on-surface-variant">Échec du chargement.</td></tr>';
      return;
    }
    if (tbody) {
      tbody.innerHTML = loans.length
        ? loans.map(loanRow).join('')
        : '<tr><td colspan="6" class="py-8 text-center text-on-surface-variant">Aucun prêt pour le moment.</td></tr>';
    }
    const active = loans.filter((l) => l.status === 'ACTIVE').length;
    if ($('loans-count')) $('loans-count').textContent = `En cours : ${active}`;
    await loadActiveLoanDetail(loans);
  }

  // ── Calendrier de remboursement + tableau d'amortissement (échéances réelles) ──
  const MONTHS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];

  async function loadActiveLoanDetail(loans) {
    const cal = $('repayment-calendar');
    const amort = $('amort-tbody');
    const active = loans.find((l) => l.status === 'ACTIVE') || loans.find((l) => l.status === 'APPROVED');
    if (!active) {
      if (cal) cal.innerHTML = '<p class="text-sm text-on-surface-variant">Aucun prêt actif — vos échéances apparaîtront ici une fois un prêt approuvé.</p>';
      if (amort) amort.innerHTML = '<tr><td colspan="5" class="p-3 text-center text-on-surface-variant">Aucune échéance.</td></tr>';
      return;
    }
    let detail;
    try {
      detail = await window.TerraApi.get(`/loans/${active.id}`);
    } catch (e) {
      return;
    }
    const inst = detail.installments || [];
    renderCalendar(cal, inst, active.id);
    renderAmort(amort, inst);
  }

  function renderCalendar(host, inst, loanId) {
    if (!host) return;
    if (!inst.length) {
      host.innerHTML = '<p class="text-sm text-on-surface-variant">Aucune échéance générée.</p>';
      return;
    }
    const nextSeq = (inst.find((i) => i.status === 'PENDING') || {}).sequence;
    host.innerHTML = inst
      .slice(0, 6)
      .map((i) => {
        const d = new Date(i.dueDate);
        const isNext = i.sequence === nextSeq;
        const paid = i.status === 'PAID' || i.status === 'LATE';
        const wrap = isNext
          ? 'bg-primary/5 border-l-4 border-primary'
          : `bg-surface-container-low border-l-4 border-outline-variant${paid ? ' opacity-60' : ''}`;
        const right = isNext
          ? `<button data-pay-inst="${i.id}" data-loan="${loanId}" title="Payer" translate="no" class="material-symbols-outlined text-primary cursor-pointer hover:scale-110 transition-transform">payments</button>`
          : paid
            ? '<span translate="no" class="material-symbols-outlined text-primary/40">check_circle</span>'
            : '<span translate="no" class="material-symbols-outlined text-on-surface-variant/40">schedule</span>';
        return `
          <div class="flex items-center gap-4 p-3 ${wrap} rounded-xl">
            <div class="bg-surface-container-lowest h-12 w-12 rounded-lg flex flex-col items-center justify-center shadow-sm">
              <span class="text-[10px] font-bold uppercase text-on-surface-variant">${MONTHS[d.getMonth()]}</span>
              <span class="text-xl font-bold ${isNext ? 'text-primary' : 'text-on-surface-variant'} leading-none">${String(d.getDate()).padStart(2, '0')}</span>
            </div>
            <div class="flex-1">
              <p class="text-sm font-bold text-on-surface">Échéance #${i.sequence}</p>
              <p class="text-xs text-on-surface-variant">${fmt(i.totalDue)} • ${paid ? 'Payé' : isNext ? 'À venir' : 'Planifié'}</p>
            </div>
            ${right}
          </div>`;
      })
      .join('');
    host.querySelectorAll('[data-pay-inst]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        try {
          await window.TerraApi.post(`/loans/${btn.dataset.loan}/installments/${btn.dataset.payInst}/pay`, {});
          window.TerraUI?.toast('Échéance réglée.');
          await loadLoans();
        } catch (e) {
          window.TerraUI?.toast(e.message || 'Échec du paiement.');
        }
      }),
    );
  }

  function renderAmort(host, inst) {
    if (!host) return;
    if (!inst.length) {
      host.innerHTML = '<tr><td colspan="5" class="p-3 text-center text-on-surface-variant">Aucune échéance (prêt non décaissé).</td></tr>';
      return;
    }
    host.innerHTML = inst
      .map((i) => {
        const d = new Date(i.dueDate).toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' });
        return `
          <tr class="bg-surface-container-low/40">
            <td class="p-2 font-bold">${d}</td>
            <td class="p-2">${fmt(i.principalDue)}</td>
            <td class="p-2">${fmt(i.interestDue)}</td>
            <td class="p-2 font-bold">${fmt(i.totalDue)}</td>
            <td class="p-2">${fmt(i.balanceAfter)}</td>
          </tr>`;
      })
      .join('');
  }

  document.addEventListener('DOMContentLoaded', async () => {
    try {
      const me = await window.TerraApi.me();
      renderGauge(me.reliabilityScore ?? 100);
    } catch (e) {
      return;
    }

    $('loan-amount')?.addEventListener('input', () => {
      clearTimeout(debounce);
      debounce = setTimeout(runPreview, 300);
    });
    $('loan-term')?.addEventListener('change', runPreview);

    const form = $('loan-form');
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const principal = parseFloat($('loan-amount')?.value) || 0;
      const termMonths = parseInt($('loan-term')?.value, 10) || 12;
      const purpose = $('loan-purpose')?.value?.trim();
      if (principal < 1) {
        alert('Veuillez saisir un montant valide.');
        return;
      }
      const btn = form.querySelector('button[type="submit"]');
      const original = btn ? btn.textContent : '';
      if (btn) { btn.disabled = true; btn.textContent = 'Envoi…'; }
      try {
        await window.TerraApi.post('/loans', { principal, interestRate: COMMUNITY_RATE, termMonths, purpose });
        form.reset();
        if ($('calc-monthly')) $('calc-monthly').textContent = '—';
        await loadLoans();
        if (btn) btn.textContent = '✓ Demande envoyée';
        setTimeout(() => { if (btn) { btn.disabled = false; btn.textContent = original; } }, 1800);
      } catch (err) {
        if (btn) { btn.disabled = false; btn.textContent = original; }
        alert(err.message || 'Échec de la demande.');
      }
    });

    loadLoans();
  });
})();
