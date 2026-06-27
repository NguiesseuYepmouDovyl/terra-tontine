/**
 * Terra Tontine — Barre de navigation latérale réutilisable.
 *
 * Usage dans une page :
 *   <terra-sidebar active="loans"></terra-sidebar>
 *   <script src="../assets/js/components/sidebar.js"></script>
 *
 * - `active`  : clé de l'élément à surligner (dashboard, members, cycles, reports,
 *               loans, auctions, solidarity, community, settings).
 * - RBAC      : les liens restreints (ex. Configuration) sont masqués si le rôle de
 *               l'utilisateur connecté ne l'autorise pas. Le rôle est lu depuis
 *               window.TerraAuth?.role ou localStorage('terra_role'); défaut: tout afficher.
 *
 * Light DOM (pas de Shadow DOM) pour que les classes Tailwind du CDN s'appliquent.
 */
(function () {
  const NAV_ITEMS = [
    { key: 'dashboard', label: 'Tableau de bord', icon: 'dashboard', href: 'dashboard.html' },
    { key: 'members', label: 'Membres', icon: 'group', href: 'members.html', roles: ['ADMIN', 'TRESORIER'] },
    { key: 'cycles', label: 'Cycles', icon: 'account_balance_wallet', href: 'cycle-detail.html' },
    { key: 'reports', label: 'Rapports Financiers', icon: 'assessment', href: 'reports.html' },
    { key: 'loans', label: 'Prêts & Crédits', icon: 'request_quote', href: 'loans.html' },
    { key: 'auctions', label: 'Enchères & Tirages', icon: 'gavel', href: 'auctions.html' },
    { key: 'solidarity', label: 'Caisse de Solidarité', icon: 'volunteer_activism', href: 'solidarity.html' },
    { key: 'community', label: 'Vie Communautaire', icon: 'forum', href: 'community.html' },
    {
      key: 'settings',
      label: 'Configuration',
      icon: 'settings',
      href: 'settings.html',
      roles: ['ADMIN', 'TRESORIER'], // restreint
    },
  ];

  const ACTIVE_CLASS =
    'flex items-center gap-3 px-3 py-2.5 bg-secondary-container text-on-secondary-container rounded-xl font-bold transition-all duration-300 ease-in-out active:scale-95';
  const INACTIVE_CLASS =
    'flex items-center gap-3 px-3 py-2.5 text-on-surface-variant hover:text-primary transition-colors hover:bg-secondary-fixed-dim/20 rounded-xl transition-all duration-300 ease-in-out active:scale-95';

  function currentRole() {
    return (
      (window.TerraAuth && window.TerraAuth.role) ||
      localStorage.getItem('terra_role') ||
      null
    );
  }

  function canSee(item) {
    if (!item.roles) return true;
    const role = currentRole();
    if (!role) return true; // rôle inconnu (dev) → on n'empêche pas l'affichage
    return item.roles.includes(role);
  }

  class TerraSidebar extends HTMLElement {
    connectedCallback() {
      const active = this.getAttribute('active') || '';
      const role = currentRole();
      // Création de cycle réservée Trésorier/Admin (affichée si rôle inconnu, ex. dev).
      const canCreate = !role || role === 'ADMIN' || role === 'TRESORIER';
      const links = NAV_ITEMS.filter(canSee)
        .map((item) => {
          const cls = item.key === active ? ACTIVE_CLASS : INACTIVE_CLASS;
          const labelCls = item.key === active ? 'text-label-lg' : 'text-label-lg font-bold';
          return `
            <a class="${cls}" href="${item.href}" data-nav="${item.key}" title="${item.label}">
              <span translate="no" class="material-symbols-outlined">${item.icon}</span>
              <span class="${labelCls} sb-label">${item.label}</span>
            </a>`;
        })
        .join('');

      this.innerHTML = `
        <aside class="h-screen w-64 fixed left-0 top-0 bg-surface-container-low shadow-sm flex flex-col py-5 px-3 z-50 overflow-y-auto overflow-x-hidden">
          <div class="mb-6 px-1 flex items-center gap-2 justify-between shrink-0">
            <a href="dashboard.html" class="flex items-center gap-3 min-w-0">
              <div class="w-10 h-10 bg-primary rounded-lg flex items-center justify-center text-white shrink-0">
                <span translate="no" class="material-symbols-outlined" style="font-variation-settings:'FILL' 1;">nature_people</span>
              </div>
              <div class="sb-label min-w-0">
                <h1 class="text-xl font-headline font-bold text-primary truncate">Terra Tontine</h1>
                <p class="text-[10px] text-on-surface-variant uppercase tracking-widest font-bold">Épargne Communautaire</p>
              </div>
            </a>
            <button data-action="toggle-sidebar" title="Réduire / agrandir le menu" class="shrink-0 p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container-high transition-colors">
              <span translate="no" class="material-symbols-outlined">menu_open</span>
            </button>
          </div>
          <nav class="space-y-1">${links}</nav>
          <div class="mt-auto space-y-2 pt-3">
            ${canCreate ? `<button data-action="new-cycle" title="Nouveau Cycle" class="w-full py-2.5 bg-primary text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:opacity-90 transition-all active:scale-95">
              <span translate="no" class="material-symbols-outlined">add</span>
              <span class="sb-label">Nouveau Cycle</span>
            </button>` : ''}
            <div data-i18n-host class="sb-label border-t border-outline-variant/30 pt-2"></div>
            <div data-theme-host class="sb-label"></div>
            <div class="pt-2 border-t border-outline-variant/30 space-y-1">
              <a class="flex items-center gap-3 px-4 py-2 text-on-surface-variant hover:text-primary transition-colors text-sm" href="profile.html" data-nav="profile" title="Mon Profil">
                <span translate="no" class="material-symbols-outlined">account_circle</span>
                <span class="sb-label">Mon Profil</span>
              </a>
              <a class="flex items-center gap-3 px-4 py-2 text-on-surface-variant hover:text-primary transition-colors text-sm" href="#" data-action="support" title="Support">
                <span translate="no" class="material-symbols-outlined">help</span>
                <span class="sb-label">Support</span>
              </a>
              <a class="flex items-center gap-3 px-4 py-2 text-on-surface-variant hover:text-primary transition-colors text-sm" href="#" data-action="logout" title="Déconnexion">
                <span translate="no" class="material-symbols-outlined">logout</span>
                <span class="sb-label">Déconnexion</span>
              </a>
            </div>
          </div>
        </aside>`;

      // Réduction / agrandissement de la sidebar (mémorisé)
      const applyCollapsed = (v) => document.body.classList.toggle('sidebar-collapsed', v);
      applyCollapsed(localStorage.getItem('terra_sidebar') === 'collapsed');
      this.querySelector('[data-action="toggle-sidebar"]')?.addEventListener('click', () => {
        const collapsed = !document.body.classList.contains('sidebar-collapsed');
        localStorage.setItem('terra_sidebar', collapsed ? 'collapsed' : 'expanded');
        applyCollapsed(collapsed);
      });

      // Déconnexion (utilise le client API si présent)
      const logout = this.querySelector('[data-action="logout"]');
      logout?.addEventListener('click', async (e) => {
        e.preventDefault();
        try {
          if (window.TerraApi?.logout) await window.TerraApi.logout();
        } finally {
          localStorage.removeItem('terra_role');
          window.location.href = 'login.html';
        }
      });

      // Nouveau Cycle : ouvre une modale de création
      this.querySelector('[data-action="new-cycle"]')?.addEventListener('click', openNewCycleModal);
    }
  }

  function openNewCycleModal() {
    if (document.getElementById('terra-new-cycle-modal')) return;
    const today = new Date().toISOString().slice(0, 10);
    const overlay = document.createElement('div');
    overlay.id = 'terra-new-cycle-modal';
    overlay.className =
      'fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4';
    overlay.innerHTML = `
      <div class="bg-surface-container-lowest rounded-xl shadow-xl w-full max-w-md p-6 space-y-4">
        <div class="flex items-center gap-3">
          <div class="p-2 bg-primary/10 rounded-lg text-primary"><span translate="no" class="material-symbols-outlined">add_circle</span></div>
          <h3 class="text-xl font-headline font-bold text-on-surface">Nouveau Cycle</h3>
        </div>
        <form id="terra-new-cycle-form" class="space-y-3">
          <div>
            <label class="block text-sm font-bold text-on-surface-variant mb-1">Nom du cycle</label>
            <input name="name" required minlength="2" class="w-full bg-surface-container-low border-outline-variant/30 rounded-xl py-2.5 px-3 focus:ring-primary focus:border-primary" placeholder="ex: Cycle Récolte 2026"/>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-sm font-bold text-on-surface-variant mb-1">Cotisation (FCFA)</label>
              <input name="contributionAmount" type="number" min="1" required class="w-full bg-surface-container-low border-outline-variant/30 rounded-xl py-2.5 px-3 focus:ring-primary focus:border-primary" placeholder="50000"/>
            </div>
            <div>
              <label class="block text-sm font-bold text-on-surface-variant mb-1">Membres max</label>
              <input name="maxMembers" type="number" min="2" max="100" value="12" required class="w-full bg-surface-container-low border-outline-variant/30 rounded-xl py-2.5 px-3 focus:ring-primary focus:border-primary"/>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-sm font-bold text-on-surface-variant mb-1">Fréquence</label>
              <select name="frequency" class="w-full bg-surface-container-low border-outline-variant/30 rounded-xl py-2.5 px-3 focus:ring-primary focus:border-primary">
                <option value="WEEKLY">Hebdomadaire</option>
                <option value="BIWEEKLY">Bimensuelle</option>
                <option value="MONTHLY" selected>Mensuelle</option>
              </select>
            </div>
            <div>
              <label class="block text-sm font-bold text-on-surface-variant mb-1">Début</label>
              <input name="startDate" type="date" value="${today}" required class="w-full bg-surface-container-low border-outline-variant/30 rounded-xl py-2.5 px-3 focus:ring-primary focus:border-primary"/>
            </div>
          </div>
          <p data-error class="hidden text-sm text-on-error-container bg-error-container rounded-lg px-3 py-2"></p>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" data-cancel class="px-4 py-2 rounded-xl font-bold text-on-surface-variant hover:bg-surface-container-high transition-colors">Annuler</button>
            <button type="submit" class="px-5 py-2 rounded-xl font-bold bg-primary text-on-primary hover:opacity-90 transition-all active:scale-95">Créer</button>
          </div>
        </form>
      </div>`;
    document.body.appendChild(overlay);

    const close = () => overlay.remove();
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    overlay.querySelector('[data-cancel]').addEventListener('click', close);

    overlay.querySelector('#terra-new-cycle-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target;
      const err = overlay.querySelector('[data-error]');
      const btn = f.querySelector('button[type="submit"]');
      err.classList.add('hidden');
      btn.disabled = true;
      btn.textContent = 'Création…';
      try {
        const cycle = await window.TerraApi.post('/cycles', {
          name: f.name.value.trim(),
          contributionAmount: Number(f.contributionAmount.value),
          maxMembers: Number(f.maxMembers.value),
          frequency: f.frequency.value,
          startDate: new Date(f.startDate.value).toISOString(),
        });
        close();
        window.location.href = `cycle-detail.html?id=${cycle.id}`;
      } catch (e2) {
        err.textContent = e2.status === 403 ? 'Action réservée aux trésoriers et administrateurs.' : (e2.message || 'Échec de la création.');
        err.classList.remove('hidden');
        btn.disabled = false;
        btn.textContent = 'Créer';
      }
    });
  }

  if (!customElements.get('terra-sidebar')) {
    customElements.define('terra-sidebar', TerraSidebar);
  }
})();
