/**
 * Terra Tontine — Page Détail du Cycle.
 * Charge un cycle (?id=… sinon le premier cycle actif) via /cycles et /cycles/:id,
 * puis remplit l'en-tête, la liste des participants et les métriques.
 */
(function () {
  const FREQ = { WEEKLY: 'hebdomadaire', BIWEEKLY: 'bimensuel', MONTHLY: 'mensuel' };
  const STATUS = { DRAFT: 'Brouillon', ACTIVE: 'Actif', COMPLETED: 'Terminé', CANCELLED: 'Annulé' };
  const CONTRIB_STATUS = {
    PAID: { label: 'Payé', cls: 'bg-primary/10 text-primary border-primary/20' },
    PENDING: { label: 'En attente', cls: 'bg-tertiary/10 text-tertiary border-tertiary/20' },
    DECLARED: { label: 'En validation', cls: 'bg-secondary-container text-on-secondary-container border-secondary/20' },
    LATE: { label: 'En retard', cls: 'bg-error/10 text-error border-error/20' },
    MISSED: { label: 'Manqué', cls: 'bg-error/10 text-error border-error/20' },
  };

  const fmt = (v) =>
    new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'XAF', maximumFractionDigits: 0 }).format(Number(v) || 0);
  const bind = (k, v) => document.querySelectorAll(`[data-bind="${k}"]`).forEach((el) => (el.textContent = v));
  const $ = (id) => document.getElementById(id);
  const initials = (f, l) => `${(f || '?')[0]}${(l || '')[0] || ''}`.toUpperCase();
  const esc = (v) => window.TerraUtil.esc(v);

  function participantRow(c, u, meId, canManage) {
    const s = CONTRIB_STATUS[c.status] || CONTRIB_STATUS.PENDING;
    const name = `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'Membre';
    const isMine = c.userId === meId;
    let action = '';
    if (c.status === 'PENDING' && isMine && c.id) {
      action = `<button data-declare="${c.id}" class="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-bold hover:opacity-90 active:scale-95">Déclarer le paiement</button>`;
    } else if (c.status === 'DECLARED') {
      if (canManage) {
        action = `<div class="flex items-center gap-1">
            <button data-validate="${c.id}" class="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-bold hover:opacity-90 active:scale-95">Valider</button>
            <button data-reject="${c.id}" class="px-2 py-1.5 rounded-lg text-xs font-bold text-on-surface-variant hover:bg-surface-container-high">Rejeter</button>
          </div>`;
      } else if (isMine) {
        action = '<span class="text-xs text-tertiary font-bold">En attente de validation</span>';
      }
    }
    return `
      <div class="flex items-center justify-between p-4 bg-surface rounded-xl border border-outline-variant/10 hover:border-primary/30 transition-colors gap-4">
        <div class="flex items-center gap-4 min-w-0">
          <div class="w-12 h-12 rounded-full bg-primary-fixed flex items-center justify-center font-bold text-on-primary-container shrink-0">${initials(u.firstName, u.lastName)}</div>
          <div class="min-w-0">
            <p class="font-bold truncate">${esc(name)}</p>
            <p class="text-xs text-on-surface-variant">${isMine ? 'Vous' : 'Participant'}</p>
          </div>
        </div>
        <div class="text-right flex items-center gap-4 shrink-0">
          <div class="hidden sm:block">
            <p class="text-sm font-bold">${fmt(c.amount)}</p>
            <p class="text-[10px] text-on-surface-variant uppercase">Cotisation</p>
          </div>
          <span class="px-3 py-1 ${s.cls} rounded-full text-xs font-bold border">${s.label}</span>
          ${action}
        </div>
      </div>`;
  }

  // Câble les boutons d'action (déclarer / valider / rejeter) des lignes participants.
  function wireContribActions(scope) {
    const wire = (attr, path, okMsg) => {
      scope.querySelectorAll(`[${attr}]`).forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute(attr);
          btn.disabled = true;
          try {
            await window.TerraApi.post(`/cycles/contributions/${id}/${path}`, {});
            window.TerraUI?.toast(okMsg);
            location.reload();
          } catch (e) {
            btn.disabled = false;
            window.TerraUI?.toast(e.message || 'Échec.');
          }
        });
      });
    };
    wire('data-declare', 'declare', 'Paiement déclaré — en attente de validation du trésorier.');
    wire('data-validate', 'validate', 'Cotisation validée.');
    wire('data-reject', 'reject', 'Déclaration rejetée.');
  }

  const TL_MONTHS = ['JAN', 'FÉV', 'MAR', 'AVR', 'MAI', 'JUIN', 'JUIL', 'AOÛT', 'SEP', 'OCT', 'NOV', 'DÉC'];

  // Frise chronologique : un nœud par tour (échéance distincte), statut terminé/actuel/à venir.
  function renderTimeline(track, badge, cycle, contributions) {
    if (!track) return;
    const byDate = new Map();
    contributions.forEach((c) => {
      const k = new Date(c.dueDate).toISOString().slice(0, 10);
      if (!byDate.has(k)) byDate.set(k, []);
      byDate.get(k).push(c);
    });
    const rounds = [...byDate.entries()]
      .map(([k, cs]) => ({ date: new Date(k), allPaid: cs.every((c) => c.status === 'PAID' || c.status === 'LATE') }))
      .sort((a, b) => a.date - b.date);

    if (!rounds.length) {
      track.style.minWidth = '0';
      track.innerHTML = '<p class="text-sm text-on-surface-variant py-8">Échéancier non généré — activez le cycle pour le voir apparaître.</p>';
      if (badge) badge.textContent = STATUS[cycle.status] || cycle.status;
      return;
    }

    let currentIdx = rounds.findIndex((r) => !r.allPaid);
    if (currentIdx === -1) currentIdx = rounds.length;
    const pct = Math.round((currentIdx / rounds.length) * 100);
    if (badge) badge.textContent = `Tour ${Math.min(currentIdx + 1, rounds.length)} sur ${rounds.length}`;

    const nodes = rounds
      .map((r, i) => {
        const m = TL_MONTHS[r.date.getMonth()];
        let circle;
        let label;
        let scale = '';
        if (i < currentIdx) {
          circle = '<div class="w-16 h-16 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-md"><span translate="no" class="material-symbols-outlined">check</span></div>';
          label = `<p class="font-bold text-sm">${m}</p><p class="text-xs text-on-surface-variant">Terminé</p>`;
        } else if (i === currentIdx) {
          circle = `<div class="w-16 h-16 rounded-full bg-tertiary text-on-tertiary flex items-center justify-center shadow-lg ring-4 ring-tertiary-fixed"><span class="font-bold text-sm">${m}</span></div>`;
          label = '<p class="font-bold text-sm text-tertiary">ACTUEL</p><p class="text-xs text-on-surface-variant font-bold">En cours</p>';
          scale = ' transform scale-110';
        } else {
          circle = '<div class="w-16 h-16 rounded-full bg-surface-container-highest border-2 border-dashed border-outline-variant flex items-center justify-center"><span translate="no" class="material-symbols-outlined text-outline-variant">schedule</span></div>';
          label = `<p class="font-bold text-sm text-on-surface-variant">${m}</p><p class="text-xs text-on-surface-variant">À venir</p>`;
        }
        return `<div class="flex flex-col items-center gap-4 relative z-10 w-24${scale}">${circle}<div class="text-center">${label}</div></div>`;
      })
      .join('');

    track.style.minWidth = `${Math.max(600, rounds.length * 130)}px`;
    track.innerHTML =
      '<div class="absolute top-8 left-0 w-full h-1 bg-outline-variant/30 rounded-full -z-0"></div>' +
      `<div class="absolute top-8 left-0 h-1 bg-primary rounded-full -z-0" style="width:${pct}%"></div>` +
      nodes;
  }

  // Sélecteur permettant de passer d'un cycle à l'autre.
  function populateSwitcher(cycles, currentId) {
    const sel = document.getElementById('cycle-switcher');
    if (!sel || !cycles || cycles.length <= 1) return;
    sel.innerHTML = cycles
      .map((c) => `<option value="${c.id}" ${c.id === currentId ? 'selected' : ''}>${esc(c.name)} — ${STATUS[c.status] || c.status}</option>`)
      .join('');
    sel.classList.remove('hidden');
    sel.addEventListener('change', () => {
      if (sel.value && sel.value !== currentId) location.href = `cycle-detail.html?id=${sel.value}`;
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    let me;
    try {
      me = await window.TerraApi.me();
    } catch (e) {
      return;
    }

    let cycleId = new URLSearchParams(location.search).get('id');
    let allCycles = [];
    try { allCycles = await window.TerraApi.get('/cycles'); } catch (e) { /* ignore */ }
    try {
      if (!cycleId) {
        if (!allCycles.length) {
          bind('cycleName', 'Aucun cycle');
          bind('cycleSubtitle', 'Créez un cycle pour commencer.');
          return;
        }
        cycleId = allCycles[0].id; // le plus récemment créé
      }
      populateSwitcher(allCycles, cycleId);

      const cycle = await window.TerraApi.get(`/cycles/${cycleId}`);
      const members = cycle.memberships || [];
      const contributions = cycle.contributions || [];

      // En-tête
      bind('cycleName', cycle.name);
      const start = new Date(cycle.startDate).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
      bind(
        'cycleSubtitle',
        `${STATUS[cycle.status] || cycle.status} • Début ${start} • ${members.length} participant(s) • ${fmt(cycle.contributionAmount)} ${FREQ[cycle.frequency] || ''}`,
      );

      // Activation du cycle (Admin/Trésorier, seulement si brouillon) → génère l'échéancier.
      const canManage = me.role === 'ADMIN' || me.role === 'TRESORIER';
      const activateBtn = $('activate-cycle');
      if (activateBtn && canManage && cycle.status === 'DRAFT') {
        activateBtn.classList.remove('hidden');
        activateBtn.classList.add('flex');
        activateBtn.addEventListener('click', async () => {
          if (members.length < 2) {
            window.TerraUI?.toast('Au moins 2 participants sont requis pour activer.');
            return;
          }
          activateBtn.disabled = true;
          try {
            await window.TerraApi.post(`/cycles/${cycleId}/activate`, {});
            window.TerraUI?.toast('Cycle activé — échéancier généré. Vous pouvez désormais cotiser.');
            location.reload();
          } catch (e2) {
            activateBtn.disabled = false;
            window.TerraUI?.toast(e2.message || "Échec de l'activation.");
          }
        });
      }

      // Rejoindre le cycle (tout membre non encore inscrit, si le cycle est en brouillon).
      const isMember = members.some((m) => m.userId === me.id);
      const joinBtn = $('join-cycle');
      if (joinBtn && cycle.status === 'DRAFT' && !isMember) {
        joinBtn.classList.remove('hidden');
        joinBtn.classList.add('flex');
        joinBtn.addEventListener('click', async () => {
          joinBtn.disabled = true;
          try {
            await window.TerraApi.post(`/cycles/${cycleId}/join`, {});
            window.TerraUI?.toast('Vous avez rejoint le cycle.');
            location.reload();
          } catch (e2) {
            joinBtn.disabled = false;
            window.TerraUI?.toast(e2.message || 'Échec.');
          }
        });
      }

      // Participants : on s'appuie sur les contributions si présentes, sinon les membres
      const userMap = {};
      members.forEach((m) => (userMap[m.userId] = m.user));
      const list = $('participants-list');
      if (list) {
        if (contributions.length) {
          list.innerHTML = contributions
            .map((c) => participantRow(c, userMap[c.userId] || {}, me.id, canManage))
            .join('');
          wireContribActions(list);
        } else if (members.length) {
          list.innerHTML = members
            .map((m) => participantRow({ id: '', userId: m.userId, amount: cycle.contributionAmount, status: 'PENDING' }, m.user, me.id, false))
            .join('');
        } else {
          list.innerHTML = '<p class="text-center text-on-surface-variant py-6">Aucun participant.</p>';
        }
      }

      // Métriques
      const expected = Number(cycle.contributionAmount) * members.length;
      const collected = contributions
        .filter((c) => c.status === 'PAID' || c.status === 'LATE')
        .reduce((sum, c) => sum + Number(c.amount), 0);
      if ($('metric-goal')) $('metric-goal').textContent = fmt(expected);
      if ($('metric-collected')) $('metric-collected').textContent = `${fmt(collected)} / ${fmt(expected)}`;
      if ($('metric-collected-pct')) {
        const pct = expected ? Math.round((collected / expected) * 100) : 0;
        $('metric-collected-pct').textContent = `${pct}% collecté`;
      }

      // Prochain bénéficiaire (membre en tête d'ordre n'ayant pas encore reçu le pot)
      const nextBenef = members.find((m) => !m.hasReceivedPayout) || members[0];
      if (nextBenef) {
        bind('benefName', `${nextBenef.user.firstName} ${nextBenef.user.lastName}`);
        bind('benefSince', `Ordre de versement n°${nextBenef.payoutOrder}`);
        const benefAvatar = $('benef-avatar');
        if (benefAvatar) benefAvatar.textContent = initials(nextBenef.user.firstName, nextBenef.user.lastName);
      }
      bind('benefPayout', fmt(expected));
      const nextUnpaid = contributions
        .filter((c) => c.status === 'PENDING' || c.status === 'LATE')
        .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))[0];
      bind('benefDate', nextUnpaid
        ? `Versement prévu : ${new Date(nextUnpaid.dueDate).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}`
        : 'Échéancier à venir');

      // Frise chronologique dynamique (un tour par échéance distincte)
      renderTimeline($('timeline-track'), $('timeline-badge'), cycle, contributions);

      // Versement du pot (Trésorier/Admin) si toutes les cotisations du tour sont validées.
      const payoutBtn = $('payout-btn');
      if (payoutBtn && canManage && cycle.status === 'ACTIVE' && nextBenef) {
        const paidOut = members.filter((m) => m.hasReceivedPayout).length;
        const dueDates = [...new Set(contributions.map((c) => new Date(c.dueDate).toISOString()))].sort();
        const roundDue = dueDates[paidOut];
        const roundContribs = roundDue ? contributions.filter((c) => new Date(c.dueDate).toISOString() === roundDue) : [];
        const roundCollected = roundContribs.length > 0 && roundContribs.every((c) => c.status === 'PAID' || c.status === 'LATE');
        if (roundCollected) {
          payoutBtn.classList.remove('hidden');
          payoutBtn.classList.add('flex');
          payoutBtn.addEventListener('click', async () => {
            payoutBtn.disabled = true;
            try {
              await window.TerraApi.post(`/cycles/${cycleId}/payout`, {});
              window.TerraUI?.toast('Pot versé au bénéficiaire — au tour suivant.');
              location.reload();
            } catch (e2) {
              payoutBtn.disabled = false;
              window.TerraUI?.toast(e2.message || 'Échec du versement.');
            }
          });
        }
      }

      // Télécharger l'échéancier en image PNG
      const STATUS_LBL = { PAID: 'Payé', PENDING: 'À payer', LATE: 'En retard', MISSED: 'Manqué' };
      $('download-schedule')?.addEventListener('click', () => {
        if (!window.TerraImage) return;
        if (!contributions.length) {
          window.TerraUI?.toast('Aucune échéance à exporter (cycle non activé).');
          return;
        }
        const rows = contributions
          .slice()
          .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
          .map((c) => {
            const u = userMap[c.userId] || {};
            return [
              `${(u.firstName || '').charAt(0)}. ${u.lastName || 'Membre'}`,
              new Date(c.dueDate).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit' }),
              fmt(c.amount),
              STATUS_LBL[c.status] || c.status,
            ];
          });
        window.TerraImage.table({
          title: `Échéancier — ${cycle.name}`,
          columns: ['Membre', 'Échéance', 'Montant', 'Statut'],
          rows,
          filename: `echeancier-${cycle.name.replace(/\s+/g, '-').toLowerCase()}.png`,
        });
      });
    } catch (e) {
      bind('cycleSubtitle', 'Échec du chargement du cycle.');
    }
  });
})();
