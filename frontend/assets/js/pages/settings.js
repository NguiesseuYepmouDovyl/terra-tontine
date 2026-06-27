/**
 * Terra Tontine — Page Configuration & Sanctions (ADMIN/TRESORIER).
 * - Charge/enregistre la config via /settings/config
 * - Affiche le journal des sanctions via /settings/penalties (+ levée)
 */
(function () {
  const PENALTY_STATUS = {
    PENDING: { label: 'En attente', dot: 'bg-amber-500', text: 'text-amber-700' },
    PAID: { label: 'Payée', dot: 'bg-primary', text: 'text-primary' },
    WAIVED: { label: 'Levée', dot: 'bg-outline', text: 'text-outline' },
  };

  const fmt = (v) =>
    new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'XAF', maximumFractionDigits: 0 }).format(Number(v) || 0);
  const $ = (id) => document.getElementById(id);
  const initials = (f, l) => `${(f || '?')[0]}${(l || '')[0] || ''}`.toUpperCase();
  const esc = (v) => window.TerraUtil.esc(v);

  function penaltyRow(p) {
    const s = PENALTY_STATUS[p.status] || PENALTY_STATUS.PENDING;
    const u = p.user || {};
    const action =
      p.status === 'PENDING'
        ? `<button class="text-xs font-bold text-primary hover:underline" data-waive="${p.id}">Lever</button>`
        : '<span translate="no" class="material-symbols-outlined text-outline-variant text-sm">check_circle</span>';
    return `
      <tr class="hover:bg-primary/5 transition-colors">
        <td class="px-6 py-4">
          <div class="flex items-center gap-3">
            <div class="w-8 h-8 rounded-full bg-tertiary-fixed text-on-tertiary-fixed flex items-center justify-center font-bold text-xs">${initials(u.firstName, u.lastName)}</div>
            <p class="text-sm font-bold">${esc(u.firstName) || 'Membre'} ${esc(u.lastName)}</p>
          </div>
        </td>
        <td class="px-6 py-4"><span class="px-2 py-1 bg-error-container text-on-error-container text-[10px] font-bold rounded-md">${esc(p.reason)}</span></td>
        <td class="px-6 py-4"><p class="text-sm font-bold text-error">${fmt(p.amount)}</p></td>
        <td class="px-6 py-4">
          <div class="flex items-center gap-1.5">
            <div class="w-1.5 h-1.5 rounded-full ${s.dot}"></div>
            <span class="text-xs font-medium ${s.text}">${s.label}</span>
          </div>
        </td>
        <td class="px-6 py-4 text-right">${action}</td>
      </tr>`;
  }

  async function loadPenalties() {
    const tbody = $('penalties-tbody');
    if (!tbody) return;
    try {
      const penalties = await window.TerraApi.get('/settings/penalties');
      tbody.innerHTML = penalties.length
        ? penalties.map(penaltyRow).join('')
        : '<tr><td colspan="5" class="px-6 py-10 text-center text-on-surface-variant">Aucune sanction enregistrée.</td></tr>';
      tbody.querySelectorAll('[data-waive]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await window.TerraApi.patch(`/settings/penalties/${btn.dataset.waive}/waive`, {});
            await loadPenalties();
          } catch (e) {
            alert(e.message || 'Échec.');
          }
        });
      });
    } catch (e) {
      const msg = e.status === 403 ? 'Accès réservé aux administrateurs et trésoriers.' : 'Échec du chargement.';
      tbody.innerHTML = `<tr><td colspan="5" class="px-6 py-10 text-center text-on-surface-variant">${msg}</td></tr>`;
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    try {
      await window.TerraApi.me();
    } catch (e) {
      return;
    }

    // Config
    try {
      const cfg = await window.TerraApi.get('/settings/config');
      if ($('cfg-interest')) $('cfg-interest').value = cfg.defaultInterestRate;
      if ($('cfg-penalty')) $('cfg-penalty').value = cfg.latePenaltyAmount;
    } catch (e) {
      /* 403 ou autre : on laisse les valeurs par défaut */
    }

    $('cfg-save')?.addEventListener('click', async () => {
      const btn = $('cfg-save');
      const original = btn.innerHTML;
      btn.disabled = true;
      try {
        await window.TerraApi.patch('/settings/config', {
          defaultInterestRate: parseFloat($('cfg-interest')?.value) || 0,
          latePenaltyAmount: parseFloat($('cfg-penalty')?.value) || 0,
        });
        btn.innerHTML = '<span translate="no" class="material-symbols-outlined">check</span> Enregistré';
      } catch (e) {
        btn.innerHTML = '<span translate="no" class="material-symbols-outlined">error</span> ' + (e.status === 403 ? 'Réservé Admin' : 'Erreur');
      } finally {
        setTimeout(() => { btn.disabled = false; btn.innerHTML = original; }, 1800);
      }
    });

    // Fréquence du cycle : sélection segmentée (visuelle)
    const FREQ = ['Hebdomadaire', 'Bimensuelle', 'Mensuelle'];
    const freqBtns = [...document.querySelectorAll('button')].filter((b) => FREQ.includes(b.textContent.trim()));
    freqBtns.forEach((b) => {
      b.dataset.wired = '1';
      b.addEventListener('click', () => {
        freqBtns.forEach((x) => (x.className = 'py-3 px-2 border-2 border-outline-variant text-on-surface-variant rounded-xl text-sm font-bold hover:bg-surface-container-high transition-colors'));
        b.className = 'py-3 px-2 border-2 border-primary bg-primary/5 text-primary rounded-xl text-sm font-bold';
        window.TerraUI?.toast(`Fréquence : ${b.textContent.trim()}`);
      });
    });

    // Export du journal des sanctions (icône download dans l'en-tête du log)
    document.querySelectorAll('button').forEach((b) => {
      const icon = b.querySelector('.material-symbols-outlined')?.textContent.trim();
      if (icon === 'download' && !b.dataset.wired) {
        b.dataset.wired = '1';
        b.addEventListener('click', async () => {
          try {
            const penalties = await window.TerraApi.get('/settings/penalties');
            if (!penalties.length) { window.TerraUI?.toast('Aucune sanction à exporter.'); return; }
            window.TerraImage?.table({
              title: 'Journal des sanctions — Terra Tontine',
              columns: ['Membre', 'Motif', 'Montant', 'Statut'],
              rows: penalties.map((p) => [
                `${p.user?.firstName || ''} ${p.user?.lastName || ''}`.trim() || 'Membre',
                p.reason, fmt(p.amount),
                { PENDING: 'En attente', PAID: 'Payée', WAIVED: 'Levée' }[p.status] || p.status,
              ]),
              filename: 'sanctions-terra-tontine.pdf',
            });
          } catch (e) {
            window.TerraUI?.toast('Export indisponible.');
          }
        });
      }
    });

    loadPenalties();
  });
})();
