/**
 * Terra Tontine — Page Mon Profil.
 * Identité via /auth/me et détail du score via /reliability/me.
 * Édition réelle du profil (nom, e-mail, téléphone) et du mot de passe.
 */
(function () {
  const ROLE_LABELS = { ADMIN: 'Administrateur', TRESORIER: 'Trésorier', MEMBRE: 'Membre' };
  const GAUGE_CIRCUMFERENCE = 226.2; // 2π·36 (cf. SVG)
  const INPUT =
    'w-full bg-surface-container-low border-outline-variant/30 rounded-xl py-2.5 px-3 focus:ring-primary focus:border-primary';

  const bind = (k, v) => document.querySelectorAll(`[data-bind="${k}"]`).forEach((el) => (el.textContent = v));
  const $ = (id) => document.getElementById(id);
  const formatXAF = (v) =>
    new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'XAF', maximumFractionDigits: 0 }).format(Number(v) || 0);
  const shortDate = (iso) => new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
  const isPaid = (c) => c.status === 'PAID' || c.status === 'LATE'; // LATE = payé en retard

  let me = null; // utilisateur courant (mis à jour après édition)

  function reliabLabel(score) {
    if (score >= 90) return 'Très fiable';
    if (score >= 75) return 'Fiable';
    if (score >= 50) return 'Correct';
    return 'Fragile';
  }

  // Met à jour l'affichage (page + topbar) après un changement d'identité.
  function applyIdentity(u) {
    me = { ...me, ...u };
    bind('userName', `${u.firstName} ${u.lastName}`);
    bind('userRole', ROLE_LABELS[u.role] || u.role);
    if (u.avatarUrl) {
      document.querySelectorAll('[data-bind="userAvatar"]').forEach((img) => (img.src = u.avatarUrl));
    }
    if (window.TerraAuth) Object.assign(window.TerraAuth, u);
  }

  document.addEventListener('DOMContentLoaded', async () => {
    try {
      me = await window.TerraApi.me();
    } catch (e) {
      return;
    }

    bind('userName', `${me.firstName} ${me.lastName}`);
    bind('userRole', ROLE_LABELS[me.role] || me.role);
    document.querySelectorAll('[data-bind="userAvatar"]').forEach((img) => {
      if (me.avatarUrl) img.src = me.avatarUrl;
    });

    // Ancienneté (immédiat, depuis /auth/me)
    const since = me.createdAt
      ? new Date(me.createdAt).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
      : null;
    bind('memberSince', since ? `Membre depuis ${since}` : 'Membre Terra Tontine');

    // Fiabilité + cotisations chargées EN PARALLÈLE (plus de cascade lente)
    const [breakdown, contributions] = await Promise.all([
      window.TerraApi.get('/reliability/me').catch(() => null),
      window.TerraApi.get('/cycles/contributions/mine').catch(() => null),
    ]);

    const score = breakdown && typeof breakdown.score === 'number'
      ? breakdown.score
      : (me.reliabilityScore ?? 100);
    bind('reliabScore', `${score}%`);
    bind('reliabLabel', reliabLabel(score));
    const gauge = $('profile-gauge');
    if (gauge) gauge.setAttribute('stroke-dashoffset', String(GAUGE_CIRCUMFERENCE * (1 - score / 100)));

    // Données réelles : score d'impact, badges, épargne, cycles, historique
    renderImpact(breakdown);
    renderBadges(breakdown);
    renderContributions(contributions);

    // Partager le profil → copie le lien
    $('share-profile-btn')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(window.location.href);
        window.TerraUI?.toast('Lien du profil copié.');
      } catch (e) {
        window.TerraUI?.toast('Copie impossible.');
      }
    });

    // ── Modifier le profil (identité + mot de passe) ──
    $('edit-profile-btn')?.addEventListener('click', () => openEditModal());

    // ── Changement de photo de profil (bouton appareil-photo dédié) ──
    const input = $('avatar-input');
    $('avatar-edit-btn')?.addEventListener('click', () => input?.click());

    input?.addEventListener('change', async () => {
      const file = input.files && input.files[0];
      if (!file) return;
      if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) {
        window.TerraUI?.toast('Format non supporté (PNG, JPG, WEBP).');
        return;
      }
      try {
        const dataUrl = await resizeImage(file, 256);
        const updated = await window.TerraApi.patch('/users/me/avatar', { avatar: dataUrl });
        document.querySelectorAll('[data-bind="userAvatar"]').forEach((img) => (img.src = updated.avatarUrl));
        if (window.TerraAuth) window.TerraAuth.avatarUrl = updated.avatarUrl;
        me = { ...me, avatarUrl: updated.avatarUrl };
        window.TerraUI?.toast('Photo de profil mise à jour.');
      } catch (e) {
        window.TerraUI?.toast(e.message || 'Échec de la mise à jour.');
      } finally {
        input.value = '';
      }
    });

    // ── Liens « Quick Settings » (câblés par data-action) ──
    document.querySelector('[data-action="edit-profile"]')?.addEventListener('click', () => openEditModal());
    document.querySelector('[data-action="edit-password"]')?.addEventListener('click', () => openEditModal({ focusPassword: true }));
  });

  // ── Modale d'édition du profil ──
  function openEditModal(opts = {}) {
    if (document.getElementById('terra-edit-profile')) return;
    const o = document.createElement('div');
    o.id = 'terra-edit-profile';
    o.className = 'fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4';
    const esc = (v) => window.TerraUtil.esc(v ?? '');
    o.innerHTML = `
      <div class="bg-surface-container-lowest rounded-xl shadow-xl w-full max-w-md p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <h3 class="text-xl font-headline font-bold text-on-surface">Modifier le profil</h3>
        <form id="terra-edit-profile-form" class="space-y-4">
          <div class="space-y-3">
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-sm font-bold text-on-surface-variant mb-1">Prénom</label>
                <input name="firstName" required minlength="2" value="${esc(me.firstName)}" class="${INPUT}"/>
              </div>
              <div>
                <label class="block text-sm font-bold text-on-surface-variant mb-1">Nom</label>
                <input name="lastName" required minlength="2" value="${esc(me.lastName)}" class="${INPUT}"/>
              </div>
            </div>
            <div>
              <label class="block text-sm font-bold text-on-surface-variant mb-1">E-mail</label>
              <input name="email" type="email" required value="${esc(me.email)}" class="${INPUT}"/>
            </div>
            <div>
              <label class="block text-sm font-bold text-on-surface-variant mb-1">Téléphone</label>
              <input name="phone" type="tel" placeholder="Optionnel" value="${esc(me.phone)}" class="${INPUT}"/>
            </div>
          </div>

          <div class="border-t border-outline-variant/30 pt-4 space-y-3">
            <p class="text-sm font-bold text-on-surface">Changer le mot de passe <span class="font-normal text-on-surface-variant">(optionnel)</span></p>
            <div>
              <label class="block text-sm font-bold text-on-surface-variant mb-1">Mot de passe actuel</label>
              <input name="currentPassword" type="password" autocomplete="current-password" class="${INPUT}"/>
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-sm font-bold text-on-surface-variant mb-1">Nouveau</label>
                <input name="newPassword" type="password" autocomplete="new-password" minlength="8" class="${INPUT}"/>
              </div>
              <div>
                <label class="block text-sm font-bold text-on-surface-variant mb-1">Confirmer</label>
                <input name="confirmPassword" type="password" autocomplete="new-password" minlength="8" class="${INPUT}"/>
              </div>
            </div>
          </div>

          <p data-error class="hidden text-sm text-on-error-container bg-error-container rounded-lg px-3 py-2"></p>
          <div class="flex justify-end gap-2 pt-1">
            <button type="button" data-cancel class="px-4 py-2 rounded-xl font-bold text-on-surface-variant hover:bg-surface-container-high transition-colors">Annuler</button>
            <button type="submit" class="px-5 py-2 rounded-xl font-bold bg-primary text-on-primary hover:opacity-90 transition-all active:scale-95">Enregistrer</button>
          </div>
        </form>
      </div>`;
    document.body.appendChild(o);

    const close = () => o.remove();
    o.addEventListener('click', (e) => { if (e.target === o || e.target.closest('[data-cancel]')) close(); });
    if (opts.focusPassword) o.querySelector('[name="currentPassword"]')?.focus();
    else o.querySelector('[name="firstName"]')?.focus();

    o.querySelector('#terra-edit-profile-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target;
      const err = o.querySelector('[data-error]');
      const btn = f.querySelector('button[type="submit"]');
      const showError = (msg) => { err.textContent = msg; err.classList.remove('hidden'); };
      err.classList.add('hidden');

      const cur = f.currentPassword.value;
      const nw = f.newPassword.value;
      const cf = f.confirmPassword.value;
      const wantsPwd = !!(cur || nw || cf);
      if (wantsPwd) {
        if (nw.length < 8) return showError('Le nouveau mot de passe doit contenir au moins 8 caractères.');
        if (nw !== cf) return showError('Les deux mots de passe ne correspondent pas.');
        if (!cur) return showError('Saisissez votre mot de passe actuel.');
      }

      btn.disabled = true;
      btn.textContent = 'Enregistrement…';
      try {
        const updated = await window.TerraApi.patch('/users/me', {
          firstName: f.firstName.value.trim(),
          lastName: f.lastName.value.trim(),
          email: f.email.value.trim(),
          phone: f.phone.value.trim(),
        });
        applyIdentity(updated);

        if (wantsPwd) {
          await window.TerraApi.patch('/users/me/password', { currentPassword: cur, newPassword: nw });
        }
        close();
        window.TerraUI?.toast(wantsPwd ? 'Profil et mot de passe mis à jour.' : 'Profil mis à jour.');
      } catch (e2) {
        // Le profil a pu être enregistré avant l'échec du mot de passe : message explicite.
        showError(e2.message || 'Échec de la mise à jour.');
        btn.disabled = false;
        btn.textContent = 'Enregistrer';
      }
    });
  }

  // ── Score d'impact (dérivé de la ponctualité réelle) ──
  function renderImpact(b) {
    if (!b) { bind('impactScore', '—'); bind('impactNote', 'Score indisponible'); return; }
    const ratio = typeof b.onTimeRatio === 'number' ? b.onTimeRatio : 1;
    bind('impactScore', (ratio * 10).toFixed(1));
    bind('impactNote', b.totalDue > 0 ? `${b.onTime}/${b.totalDue} cotisations à temps` : 'Pas encore de cotisation');
  }

  // ── Badges (gagnés selon des critères réels du score de fiabilité) ──
  function renderBadges(b) {
    const host = $('profile-badges');
    if (!host) return;
    const bd = b || { totalDue: 0, onTime: 0, late: 0, missed: 0, unpaidPenalties: 0, seniorityMonths: 0 };
    const badges = [
      { icon: 'verified', label: 'Payeur ponctuel', desc: `${bd.onTime} paiement${bd.onTime > 1 ? 's' : ''} à temps`, earned: bd.totalDue > 0 && bd.late === 0 && bd.missed === 0 },
      { icon: 'shield', label: 'Sans pénalité', desc: 'Aucune pénalité en cours', earned: bd.unpaidPenalties === 0 },
      { icon: 'schedule', label: 'Membre fidèle', desc: `${bd.seniorityMonths} mois d'ancienneté`, earned: bd.seniorityMonths >= 6 },
      { icon: 'savings', label: 'Premier pas', desc: 'Première cotisation réglée', earned: bd.onTime >= 1 },
    ];
    host.innerHTML = badges
      .map((bg) =>
        bg.earned
          ? `<div class="flex flex-col items-center text-center p-3 rounded-lg hover:bg-surface-container-low transition-colors group">
              <div class="w-14 h-14 rounded-full bg-primary-fixed-dim/30 flex items-center justify-center text-primary mb-2 group-hover:scale-110 transition-transform">
                <span translate="no" class="material-symbols-outlined text-3xl" style="font-variation-settings: 'FILL' 1;">${bg.icon}</span>
              </div>
              <span class="text-xs font-bold">${bg.label}</span>
              <p class="text-[10px] text-on-surface-variant leading-tight mt-1">${bg.desc}</p>
            </div>`
          : `<div class="flex flex-col items-center justify-center text-center p-3 rounded-lg border-2 border-dashed border-outline-variant opacity-40">
              <span translate="no" class="material-symbols-outlined text-3xl">lock</span>
              <span class="text-[10px] font-bold mt-1">${bg.label}</span>
            </div>`,
      )
      .join('');
  }

  // ── Épargne, cycles actifs et historique (depuis /cycles/contributions/mine) ──
  function renderContributions(list) {
    if (!list) {
      const host = $('profile-cycles');
      if (host) host.innerHTML = '<p class="text-on-surface-variant text-sm md:col-span-2">Chargement impossible.</p>';
      return;
    }

    // Épargne totale = somme des cotisations réglées
    const paid = list.filter(isPaid);
    const totalSaved = paid.reduce((s, c) => s + Number(c.amount), 0);
    bind('savingsTotal', formatXAF(totalSaved));
    bind('savingsNote', `${paid.length} cotisation${paid.length > 1 ? 's' : ''} réglée${paid.length > 1 ? 's' : ''}`);

    // Regroupement par cycle
    const byCycle = new Map();
    for (const c of list) {
      const name = c.cycle?.name || 'Cycle';
      if (!byCycle.has(name)) byCycle.set(name, { name, total: 0, paid: 0, unpaid: 0, next: null });
      const g = byCycle.get(name);
      g.total += Number(c.amount);
      if (isPaid(c)) g.paid += Number(c.amount);
      else {
        g.unpaid++;
        if (!g.next || new Date(c.dueDate) < new Date(g.next.dueDate)) g.next = c;
      }
    }
    const cycles = [...byCycle.values()];
    const active = cycles.filter((g) => g.unpaid > 0);
    bind('activeCyclesCount', `${active.length} cagnotte${active.length > 1 ? 's' : ''} active${active.length > 1 ? 's' : ''}`);

    // Prochaine échéance globale (la plus proche non réglée)
    const nextUnpaid = list
      .filter((c) => !isPaid(c))
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))[0];
    if (nextUnpaid) {
      const days = Math.ceil((new Date(nextUnpaid.dueDate) - Date.now()) / 86400000);
      bind('nextDueNote', days < 0 ? `En retard de ${-days} j` : days === 0 ? "Échéance aujourd'hui" : `Échéance dans ${days} jour${days > 1 ? 's' : ''}`);
    } else {
      bind('nextDueNote', list.length ? 'À jour ✓' : 'Aucune échéance');
    }

    renderCycleCards(active.length ? active : cycles);
    renderHistory(paid);
    wireStatement(paid);
  }

  function renderCycleCards(cycles) {
    const host = $('profile-cycles');
    if (!host) return;
    if (!cycles.length) {
      host.innerHTML = '<p class="text-on-surface-variant text-sm md:col-span-2">Vous ne participez à aucun cycle pour le moment.</p>';
      return;
    }
    const esc = (v) => window.TerraUtil.esc(v);
    host.innerHTML = cycles
      .slice(0, 4)
      .map((g) => {
        const pct = g.total ? Math.round((g.paid / g.total) * 100) : 0;
        const badge = g.unpaid > 0
          ? '<span class="bg-primary-fixed text-on-primary-fixed px-2 py-1 rounded text-[10px] font-bold">EN COURS</span>'
          : '<span class="bg-tertiary-fixed text-on-tertiary-fixed px-2 py-1 rounded text-[10px] font-bold">À JOUR</span>';
        const next = g.next ? `${shortDate(g.next.dueDate)} • ${formatXAF(g.next.amount)}` : 'Aucune';
        return `
          <div class="bg-white rounded-xl p-5 shadow-sm hover:shadow-md transition-shadow border border-outline-variant/10">
            <div class="flex justify-between items-start mb-4">
              <div><h4 class="font-bold text-lg">${esc(g.name)}</h4>
              <p class="text-xs text-on-surface-variant">Cagnotte</p></div>
              ${badge}
            </div>
            <div class="space-y-3">
              <div class="flex justify-between text-xs"><span>Progression de la cagnotte</span>
              <span class="font-bold">${formatXAF(g.paid)} / ${formatXAF(g.total)}</span></div>
              <div class="w-full bg-surface-container-highest h-2 rounded-full overflow-hidden">
                <div class="bg-primary h-full rounded-full" style="width: ${pct}%"></div>
              </div>
              <div class="flex items-center justify-between pt-2">
                <div class="flex flex-col">
                  <span class="text-[10px] text-on-surface-variant uppercase">Prochaine cotisation</span>
                  <span class="text-sm font-bold">${next}</span>
                </div>
              </div>
            </div>
          </div>`;
      })
      .join('');
  }

  function renderHistory(paid) {
    const tb = $('profile-history-tbody');
    if (!tb) return;
    const esc = (v) => window.TerraUtil.esc(v);
    const rows = [...paid]
      .sort((a, b) => new Date(b.paidDate || b.dueDate) - new Date(a.paidDate || a.dueDate))
      .slice(0, 8);
    if (!rows.length) {
      tb.innerHTML = '<tr><td colspan="4" class="px-6 py-6 text-center text-on-surface-variant text-sm">Aucune cotisation réglée pour le moment.</td></tr>';
      return;
    }
    tb.innerHTML = rows
      .map((c) => {
        const late = c.status === 'LATE';
        const d = new Date(c.paidDate || c.dueDate).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
        return `
          <tr class="hover:bg-surface-container/30 transition-colors">
            <td class="px-6 py-4 text-sm">${d}</td>
            <td class="px-6 py-4 text-sm font-bold">${formatXAF(c.amount)}</td>
            <td class="px-6 py-4 text-sm">${esc(c.cycle?.name || 'Cycle')}</td>
            <td class="px-6 py-4">
              <span class="inline-flex items-center gap-1 ${late ? 'text-tertiary' : 'text-primary'} text-xs font-bold">
                <span translate="no" class="material-symbols-outlined text-[14px]">${late ? 'schedule' : 'check_circle'}</span>${late ? 'Payé (retard)' : 'Payé'}</span>
            </td>
          </tr>`;
      })
      .join('');
  }

  // « Télécharger le relevé » → PDF des cotisations réglées
  function wireStatement(paid) {
    const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Télécharger le relevé');
    if (!btn) return;
    btn.dataset.wired = '1';
    btn.addEventListener('click', () => {
      if (!window.TerraImage) { window.TerraUI?.toast('Export indisponible.'); return; }
      if (!paid.length) { window.TerraUI?.toast('Aucune cotisation à exporter.'); return; }
      window.TerraImage.table({
        title: 'Relevé de cotisations — Terra Tontine',
        columns: ['Date', 'Montant', 'Cycle', 'Statut'],
        rows: [...paid]
          .sort((a, b) => new Date(b.paidDate || b.dueDate) - new Date(a.paidDate || a.dueDate))
          .map((c) => [
            new Date(c.paidDate || c.dueDate).toLocaleDateString('fr-FR'),
            formatXAF(c.amount),
            c.cycle?.name || 'Cycle',
            c.status === 'LATE' ? 'Payé (retard)' : 'Payé',
          ]),
        filename: 'releve-cotisations.pdf',
      });
    });
  }

  // Redimensionne et compresse l'image côté client → data URL JPEG
  function resizeImage(file, size) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Lecture du fichier impossible.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Image invalide.'));
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          // Recadrage centré (cover)
          const scale = Math.max(size / img.width, size / img.height);
          const w = img.width * scale;
          const h = img.height * scale;
          ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.85));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }
})();
