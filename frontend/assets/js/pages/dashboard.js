/**
 * Terra Tontine — Dashboard : alimente les indicateurs réels depuis l'API.
 * Remplit tous les éléments porteurs d'un attribut [data-bind="clé"].
 */
(function () {
  const ROLE_LABELS = { ADMIN: 'Administrateur', TRESORIER: 'Trésorier', MEMBRE: 'Membre' };

  function formatXAF(value) {
    const n = Number(value) || 0;
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'XAF',
      maximumFractionDigits: 0,
    }).format(n);
  }

  function bind(key, value) {
    document.querySelectorAll(`[data-bind="${key}"]`).forEach((el) => {
      el.textContent = value;
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    // Date du jour (FR)
    const today = new Date().toLocaleDateString('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    bind('today', `Aujourd'hui, ${today}.`);

    // Profil de l'utilisateur connecté (redirige vers login si non authentifié)
    try {
      const me = await window.TerraApi.me();
      bind('userName', `${me.firstName} ${me.lastName}`);
      bind('userRole', ROLE_LABELS[me.role] || me.role);
      const avatar = document.querySelector('[data-bind="userAvatar"]');
      if (avatar && me.avatarUrl) avatar.src = me.avatarUrl;
    } catch (e) {
      return; // le client API gère la redirection
    }

    // Indicateurs du tableau de bord
    async function loadStats() {
      try {
        const stats = await window.TerraApi.get('/reports/dashboard');
        bind('totalPool', formatXAF(stats.totalSaved));
        bind('activeCycles', stats.activeCycles);
        bind('activeLoans', stats.activeLoans);
        bind('membersCount', stats.members);
        bind('membersLine', `${stats.members} membre${stats.members > 1 ? 's' : ''} actif${stats.members > 1 ? 's' : ''}`);
        bind('membersStat', stats.members);
      } catch (e) {
        console.error('Échec du chargement des indicateurs', e);
      }
    }
    window.__terraReloadStats = loadStats;
    loadStats();
    loadMyContributions();
    loadSavingsChart();
    loadActivity();
    loadCyclesAndBeneficiary();

    // « Faire une cotisation » → modale listant mes cotisations dues
    document.querySelector('[data-action="make-contribution"]')?.addEventListener('click', openContributionModal);

    // Onglets du graphique (6M / 1 an / TOUT) → bascule visuelle
    const periodBtns = [...document.querySelectorAll('button')].filter((b) => ['6M', '1 an', 'TOUT'].includes(b.textContent.trim()));
    periodBtns.forEach((b) => {
      b.dataset.wired = '1';
      b.addEventListener('click', () => {
        periodBtns.forEach((x) => (x.className = 'px-3 py-1 text-xs font-bold rounded-full hover:bg-surface-container-low'));
        b.className = 'px-3 py-1 bg-surface-container-low text-xs font-bold rounded-full';
        const t = b.textContent.trim();
        chartMonths = t === '6M' ? 6 : t === '1 an' ? 12 : 'all';
        renderSavingsChart();
      });
    });

    // « Tout voir » → page Rapports
    [...document.querySelectorAll('a, button')].filter((b) => b.textContent.trim() === 'Tout voir').forEach((b) => {
      b.dataset.wired = '1';
      b.addEventListener('click', (e) => { e.preventDefault(); window.location.href = 'reports.html'; });
    });
  });

  function statusLabel(s) {
    return { PENDING: 'À payer', LATE: 'En retard', PAID: 'Payé', MISSED: 'Manqué' }[s] || s;
  }

  // ─────────── Données réelles du tableau de bord ───────────
  const TX_META = {
    CONTRIBUTION: { label: 'Cotisation reçue', icon: 'add_card', bg: 'bg-primary-fixed', fg: 'text-primary' },
    PAYOUT: { label: 'Versement effectué', icon: 'payments', bg: 'bg-tertiary-fixed', fg: 'text-tertiary' },
    LOAN_DISBURSEMENT: { label: 'Décaissement de prêt', icon: 'account_balance', bg: 'bg-secondary-fixed-dim/40', fg: 'text-secondary' },
    LOAN_REPAYMENT: { label: 'Remboursement reçu', icon: 'savings', bg: 'bg-primary-fixed', fg: 'text-primary' },
    PENALTY: { label: 'Pénalité', icon: 'gavel', bg: 'bg-secondary-fixed-dim/40', fg: 'text-secondary' },
    SOLIDARITY_IN: { label: 'Apport à la caisse', icon: 'volunteer_activism', bg: 'bg-tertiary-fixed', fg: 'text-tertiary' },
    SOLIDARITY_OUT: { label: 'Aide de solidarité', icon: 'volunteer_activism', bg: 'bg-secondary-fixed-dim/40', fg: 'text-secondary' },
    AUCTION_PAYMENT: { label: 'Paiement d\'enchère', icon: 'gavel', bg: 'bg-primary-fixed', fg: 'text-primary' },
  };
  const FREQ = { WEEKLY: 'Hebdo', BIWEEKLY: 'Quinzaine', MONTHLY: 'Mensuel' };
  const STATUS = { DRAFT: 'Brouillon', ACTIVE: 'Actif', COMPLETED: 'Terminé', CANCELLED: 'Annulé' };
  const isPaid = (c) => c.status === 'PAID' || c.status === 'LATE';

  function timeAgo(iso) {
    const diff = Date.now() - new Date(iso).getTime();
    const h = Math.floor(diff / 3600000);
    if (h < 1) return "À l'instant";
    if (h < 24) return `Il y a ${h} h`;
    const d = Math.floor(h / 24);
    if (d === 1) return 'Hier';
    if (d < 30) return `Il y a ${d} j`;
    return new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
  }

  // Activité récente : grand livre (admin/trésorier) sinon repli sur mes cotisations.
  async function loadActivity() {
    try {
      const ledger = await window.TerraApi.get('/reports/transactions?pageSize=6');
      renderActivity(ledger.items || []);
    } catch (e) {
      try {
        const mine = await window.TerraApi.get('/cycles/contributions/mine');
        renderMyActivity(mine);
      } catch (_) {
        const host = document.getElementById('dash-activity');
        if (host) host.innerHTML = '<p class="text-sm text-on-surface-variant py-4">Activité indisponible.</p>';
      }
    }
  }

  function renderActivity(items) {
    const host = document.getElementById('dash-activity');
    if (!host) return;
    const esc = window.TerraUtil.esc;
    const top = items.slice(0, 5);
    if (!top.length) { host.innerHTML = '<p class="text-sm text-on-surface-variant py-4">Aucune activité récente.</p>'; return; }
    host.innerHTML = top
      .map((tx, i) => {
        const m = TX_META[tx.type] || { label: tx.type, icon: 'receipt_long', bg: 'bg-surface-container-highest', fg: 'text-on-surface-variant' };
        const name = tx.user ? `${esc(tx.user.firstName)} ${esc(tx.user.lastName)}` : 'Système';
        const last = i === top.length - 1;
        return `
          <div class="flex gap-4">
            <div class="w-10 h-10 ${m.bg} rounded-full flex items-center justify-center shrink-0">
              <span translate="no" class="material-symbols-outlined ${m.fg} text-xl">${m.icon}</span>
            </div>
            <div class="flex-1 ${last ? '' : 'border-b border-outline-variant/30 pb-4'}">
              <p class="text-sm font-bold">${m.label}</p>
              <p class="text-xs text-on-surface-variant">${name} • ${formatXAF(tx.amount)}</p>
              <p class="text-[10px] text-on-surface-variant opacity-60 mt-1">${timeAgo(tx.createdAt)}</p>
            </div>
          </div>`;
      })
      .join('');
  }

  function renderMyActivity(list) {
    const host = document.getElementById('dash-activity');
    if (!host) return;
    const esc = window.TerraUtil.esc;
    const top = list
      .filter(isPaid)
      .sort((a, b) => new Date(b.paidDate || b.dueDate) - new Date(a.paidDate || a.dueDate))
      .slice(0, 5);
    if (!top.length) { host.innerHTML = '<p class="text-sm text-on-surface-variant py-4">Aucune activité récente.</p>'; return; }
    host.innerHTML = top
      .map((c, i) => {
        const last = i === top.length - 1;
        return `
          <div class="flex gap-4">
            <div class="w-10 h-10 bg-primary-fixed rounded-full flex items-center justify-center shrink-0">
              <span translate="no" class="material-symbols-outlined text-primary text-xl">add_card</span>
            </div>
            <div class="flex-1 ${last ? '' : 'border-b border-outline-variant/30 pb-4'}">
              <p class="text-sm font-bold">Cotisation réglée</p>
              <p class="text-xs text-on-surface-variant">${esc(c.cycle?.name || 'Cycle')} • ${formatXAF(c.amount)}</p>
              <p class="text-[10px] text-on-surface-variant opacity-60 mt-1">${timeAgo(c.paidDate || c.dueDate)}</p>
            </div>
          </div>`;
      })
      .join('');
  }

  // Prochaine cotisation + graphique d'épargne (mes cotisations).
  async function loadMyContributions() {
    let list = [];
    try { list = await window.TerraApi.get('/cycles/contributions/mine'); } catch (e) { return; }

    const upcoming = list
      .filter((c) => c.status === 'PENDING' || c.status === 'LATE')
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))[0];
    if (upcoming) {
      bind('upCycle', `Cycle : ${upcoming.cycle?.name || '—'}`);
      bind('upAmount', formatXAF(upcoming.amount));
      const days = Math.ceil((new Date(upcoming.dueDate) - Date.now()) / 86400000);
      bind('upDue', days < 0 ? `En retard de ${-days} j` : days === 0 ? "Échéance aujourd'hui" : `Échéance dans ${days} j`);
    } else {
      bind('upCycle', 'Aucune cotisation due');
      bind('upAmount', formatXAF(0));
      bind('upDue', list.length ? 'À jour ✓' : 'Aucune échéance');
    }

  }

  // Graphique « Croissance de l'épargne » : épargne mensuelle réelle, période réglable.
  let chartData = []; // [{ date: Date, amount: number }]
  let chartMonths = 6; // 6 | 12 | 'all'

  async function loadSavingsChart() {
    // Communautaire pour Admin/Trésorier (grand livre), sinon repli sur mes cotisations.
    try {
      const ledger = await window.TerraApi.get('/reports/transactions?pageSize=500');
      chartData = (ledger.items || [])
        .filter((t) => t.type === 'CONTRIBUTION')
        .map((t) => ({ date: new Date(t.createdAt), amount: Number(t.amount) }));
    } catch (e) {
      try {
        const mine = await window.TerraApi.get('/cycles/contributions/mine');
        chartData = mine.filter(isPaid).map((c) => ({ date: new Date(c.paidDate || c.dueDate), amount: Number(c.amount) }));
      } catch (_) {
        chartData = [];
      }
    }
    renderSavingsChart();
  }

  function renderSavingsChart() {
    const host = document.getElementById('dash-chart');
    const labelsHost = document.getElementById('dash-chart-labels');
    if (!host) return;
    const now = new Date();
    let count = chartMonths === 'all' ? 6 : chartMonths;
    if (chartMonths === 'all' && chartData.length) {
      const earliest = chartData.reduce((min, d) => (d.date < min ? d.date : min), now);
      count = (now.getFullYear() - earliest.getFullYear()) * 12 + (now.getMonth() - earliest.getMonth()) + 1;
      count = Math.min(24, Math.max(6, count));
    }
    const months = [];
    for (let i = count - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleDateString('fr-FR', { month: 'short' }), total: 0 });
    }
    const idx = new Map(months.map((m) => [m.key, m]));
    chartData.forEach((d) => {
      const key = `${d.date.getFullYear()}-${d.date.getMonth()}`;
      if (idx.has(key)) idx.get(key).total += d.amount;
    });
    const max = Math.max(1, ...months.map((m) => m.total));
    host.innerHTML = months
      .map((m, i) => {
        const h = Math.max(2, Math.round((m.total / max) * 100));
        const isLast = i === months.length - 1;
        return `
          <div class="flex-1 ${isLast ? 'bg-primary' : 'bg-primary-fixed-dim/30'} rounded-t-lg group relative cursor-pointer hover:bg-primary transition-colors" style="height:${h}%">
            <div class="absolute -top-8 left-1/2 -translate-x-1/2 bg-on-surface text-white text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">${formatXAF(m.total)}</div>
          </div>`;
      })
      .join('');
    if (labelsHost) {
      const every = count > 12 ? Math.ceil(count / 12) : 1;
      labelsHost.innerHTML = months.map((m, i) => `<span>${i % every === 0 ? m.label : ''}</span>`).join('');
    }
  }

  // Cycles actifs + prochain bénéficiaire.
  async function loadCyclesAndBeneficiary() {
    let cycles = [];
    try {
      cycles = await window.TerraApi.get('/cycles');
    } catch (e) {
      const host = document.getElementById('dash-cycles');
      if (host) host.innerHTML = '<p class="text-sm text-on-surface-variant">Chargement impossible.</p>';
      return;
    }
    renderCycles(cycles);
    loadBeneficiary(cycles);
  }

  function renderCycles(cycles) {
    const host = document.getElementById('dash-cycles');
    if (!host) return;
    const esc = window.TerraUtil.esc;
    const shown = cycles
      .filter((c) => c.status === 'ACTIVE')
      .concat(cycles.filter((c) => c.status !== 'ACTIVE'))
      .slice(0, 4);
    if (!shown.length) { host.innerHTML = '<p class="text-sm text-on-surface-variant">Aucun cycle pour le moment.</p>'; return; }
    host.innerHTML = shown
      .map((c) => {
        const members = c._count?.memberships ?? 0;
        return `
          <a href="cycle-detail.html?id=${c.id}" class="flex items-center gap-4 p-4 rounded-xl bg-surface-container-low border border-outline-variant/20 hover:border-primary/40 transition-colors cursor-pointer group">
            <div class="w-12 h-12 bg-white rounded-lg flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
              <span translate="no" class="material-symbols-outlined">eco</span>
            </div>
            <div class="flex-1">
              <h4 class="font-bold text-sm">${esc(c.name)}</h4>
              <p class="text-xs text-on-surface-variant">${members} membre${members > 1 ? 's' : ''} • ${FREQ[c.frequency] || c.frequency} • ${formatXAF(c.contributionAmount)}</p>
            </div>
            <div class="text-right">
              <p class="text-sm font-black ${c.status === 'ACTIVE' ? 'text-primary' : 'text-on-surface-variant'}">${STATUS[c.status] || c.status}</p>
              <p class="text-[10px] text-on-surface-variant">${members}/${c.maxMembers} places</p>
            </div>
          </a>`;
      })
      .join('');
  }

  async function loadBeneficiary(cycles) {
    const active = cycles.find((c) => c.status === 'ACTIVE');
    if (!active) {
      bind('benefName', 'Aucun versement prévu');
      bind('benefDate', 'Aucun cycle actif');
      bind('benefPct', 'Financé : 0 %');
      bind('benefAmounts', `${formatXAF(0)} / ${formatXAF(0)}`);
      return;
    }
    let detail;
    try { detail = await window.TerraApi.get(`/cycles/${active.id}`); } catch (e) { return; }
    const members = detail.memberships || [];
    const next = members.find((m) => !m.hasReceivedPayout) || members[0];
    const pot = Number(detail.contributionAmount) * members.length;

    // Round courant = échéance non réglée la plus proche.
    const unpaid = (detail.contributions || [])
      .filter((c) => c.status === 'PENDING' || c.status === 'LATE')
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
    const nextDue = unpaid[0]?.dueDate;
    let funded = pot;
    if (nextDue) {
      const round = (detail.contributions || []).filter((c) => +new Date(c.dueDate) === +new Date(nextDue));
      funded = round.filter(isPaid).reduce((s, c) => s + Number(c.amount), 0);
    }
    const pct = pot ? Math.min(100, Math.round((funded / pot) * 100)) : 0;

    bind('benefName', next ? `${next.user.firstName} ${next.user.lastName}` : '—');
    bind('benefDate', nextDue ? `Prévu pour ${new Date(nextDue).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}` : 'Échéancier à venir');
    bind('benefPct', `Financé : ${pct} %`);
    bind('benefAmounts', `${formatXAF(funded)} / ${formatXAF(pot)}`);
    const bar = document.getElementById('dash-benef-bar');
    if (bar) bar.style.width = `${pct}%`;
  }

  async function openContributionModal() {
    if (document.getElementById('terra-contrib-modal')) return;
    const overlay = document.createElement('div');
    overlay.id = 'terra-contrib-modal';
    overlay.className = 'fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4';
    overlay.innerHTML = `
      <div class="bg-surface-container-lowest rounded-xl shadow-xl w-full max-w-lg p-6 space-y-4 max-h-[85vh] overflow-y-auto">
        <div class="flex items-center justify-between">
          <h3 class="text-xl font-headline font-bold text-on-surface">Mes cotisations</h3>
          <button data-close class="text-on-surface-variant hover:text-primary"><span translate="no" class="material-symbols-outlined">close</span></button>
        </div>
        <div data-list class="space-y-2"><p class="text-on-surface-variant text-sm py-6 text-center">Chargement…</p></div>
      </div>`;
    document.body.appendChild(overlay);
    const close = () => overlay.remove();
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    overlay.querySelector('[data-close]').addEventListener('click', close);

    const list = overlay.querySelector('[data-list]');
    async function render() {
      try {
        const all = await window.TerraApi.get('/cycles/contributions/mine');
        const due = all.filter((c) => c.status === 'PENDING' || c.status === 'LATE');
        if (!due.length) {
          list.innerHTML =
            '<div class="text-center py-6 space-y-2">' +
            '<p class="text-on-surface-variant text-sm">Aucune cotisation à régler pour le moment.</p>' +
            '<p class="text-on-surface-variant text-xs leading-relaxed">Les cotisations sont générées lorsqu\'un <b>cycle est activé</b>. ' +
            'Ouvrez un cycle puis cliquez sur « Activer le cycle » (Admin/Trésorier).</p>' +
            '<a href="cycle-detail.html" class="inline-block mt-1 text-primary text-sm font-bold hover:underline">Voir les cycles →</a>' +
            '</div>';
          return;
        }
        list.innerHTML = due
          .map((c) => {
            const date = new Date(c.dueDate).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
            const late = c.status === 'LATE';
            return `
              <div class="flex items-center justify-between p-3 bg-surface-container-low rounded-xl">
                <div>
                  <p class="font-bold text-sm">${window.TerraUtil.esc(c.cycle?.name || 'Cycle')}</p>
                  <p class="text-xs ${late ? 'text-error' : 'text-on-surface-variant'}">Échéance ${date} • ${statusLabel(c.status)}</p>
                </div>
                <div class="flex items-center gap-3">
                  <span class="font-bold text-sm">${formatXAF(c.amount)}</span>
                  <button data-declare="${c.id}" class="px-4 py-1.5 rounded-lg bg-primary text-on-primary text-sm font-bold hover:opacity-90 active:scale-95">Déclarer</button>
                </div>
              </div>`;
          })
          .join('');
        list.querySelectorAll('[data-declare]').forEach((btn) =>
          btn.addEventListener('click', async () => {
            btn.disabled = true;
            btn.textContent = '…';
            try {
              await window.TerraApi.post(`/cycles/contributions/${btn.dataset.declare}/declare`, {});
              window.TerraUI?.toast('Paiement déclaré — en attente de validation du trésorier.');
              await render();
            } catch (e) {
              btn.disabled = false;
              btn.textContent = 'Déclarer';
              window.TerraUI?.toast(e.message || 'Échec.');
            }
          }),
        );
      } catch (e) {
        list.innerHTML = `<p class="text-on-surface-variant text-sm py-6 text-center">${e.status === 401 ? 'Veuillez vous reconnecter.' : 'Échec du chargement.'}</p>`;
      }
    }
    render();
  }
})();
