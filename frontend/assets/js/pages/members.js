/**
 * Terra Tontine — Page Membres.
 * Liste réelle (/users) + onglets de filtre, ajout (POST /users), export PDF, menu Actions.
 * Réservé ADMIN/TRESORIER (403 → message).
 */
(function () {
  const ROLE_LABELS = { ADMIN: 'Administrateur', TRESORIER: 'Trésorier', MEMBRE: 'Membre' };
  const esc = (v) => window.TerraUtil.esc(v);
  // Texte d'un bouton SANS le texte de l'icône Material Symbols.
  const label = (b) => {
    const c = b.cloneNode(true);
    c.querySelectorAll('.material-symbols-outlined').forEach((s) => s.remove());
    return c.textContent.trim();
  };
  const initials = (f, l) => `${(f || '?')[0]}${(l || '')[0] || ''}`.toUpperCase();
  const fmtDate = (iso) => new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
  const scoreColor = (s) => (s >= 90 ? 'primary' : s >= 70 ? 'tertiary' : 'error');

  let allUsers = [];
  let currentFilter = 'all';

  function rowHtml(u) {
    const color = scoreColor(u.reliabilityScore);
    const avatar = u.avatarUrl
      ? `<img class="w-full h-full object-cover" src="${esc(u.avatarUrl)}" alt=""/>`
      : `<div class="w-full h-full flex items-center justify-center text-on-primary-container font-bold text-sm">${initials(u.firstName, u.lastName)}</div>`;
    const status = u.isActive
      ? '<span class="px-3 py-1 bg-primary-container/20 text-primary text-[10px] font-bold uppercase rounded-full tracking-wider">Actif</span>'
      : '<span class="px-3 py-1 bg-surface-container-highest text-on-surface-variant text-[10px] font-bold uppercase rounded-full tracking-wider">Inactif</span>';
    return `
      <tr class="hover:bg-surface-container-low/30 transition-colors group">
        <td class="px-6 py-4">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-full overflow-hidden bg-primary-fixed">${avatar}</div>
            <div><p class="font-bold text-on-surface">${esc(u.firstName)} ${esc(u.lastName)}</p>
            <p class="text-xs text-on-surface-variant">${esc(u.email)}</p></div>
          </div>
        </td>
        <td class="px-6 py-4"><p class="text-sm text-on-surface">${fmtDate(u.createdAt)}</p></td>
        <td class="px-6 py-4">
          <div class="flex items-center gap-2">
            <span class="text-sm font-bold text-${color}">${u.reliabilityScore}%</span>
            <div class="w-16 h-1.5 bg-surface-container-highest rounded-full"><div class="bg-${color} h-1.5 rounded-full" style="width: ${u.reliabilityScore}%"></div></div>
          </div>
        </td>
        <td class="px-6 py-4"><p class="text-sm text-on-surface">${ROLE_LABELS[u.role] || u.role}</p></td>
        <td class="px-6 py-4">${status}</td>
        <td class="px-6 py-4 text-right">
          <button data-menu data-id="${u.id}" data-name="${esc(u.firstName)} ${esc(u.lastName)}" data-active="${u.isActive}" class="p-2 text-on-surface-variant hover:text-primary rounded-full hover:bg-primary-container/10">
            <span translate="no" class="material-symbols-outlined">more_vert</span>
          </button>
        </td>
      </tr>`;
  }

  const tbody = () => document.getElementById('members-tbody');
  const info = () => document.getElementById('members-pagination-info');

  function filtered() {
    if (currentFilter === 'active') return allUsers.filter((u) => u.isActive);
    if (currentFilter === 'high') return allUsers.filter((u) => u.reliabilityScore >= 90);
    if (currentFilter === 'new') {
      const cut = Date.now() - 30 * 24 * 3600 * 1000;
      return allUsers.filter((u) => new Date(u.createdAt).getTime() >= cut);
    }
    if (currentFilter.startsWith('role:')) return allUsers.filter((u) => u.role === currentFilter.slice(5));
    return allUsers;
  }

  function render() {
    const body = tbody();
    if (!body) return;
    const list = filtered();
    body.innerHTML = list.length
      ? list.map(rowHtml).join('')
      : '<tr><td colspan="6" class="px-6 py-10 text-center text-on-surface-variant">Aucun membre.</td></tr>';
    if (info()) info().innerHTML = `Affichage de <span class="font-bold">${list.length}</span> membre(s)`;
    wireRowMenus();
  }

  // ── Menu Actions (⋮) ──
  function wireRowMenus() {
    tbody().querySelectorAll('[data-menu]').forEach((btn) => {
      btn.dataset.wired = '1';
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        document.getElementById('terra-row-menu')?.remove();
        const id = btn.dataset.id;
        const active = btn.dataset.active === 'true';
        const menu = document.createElement('div');
        menu.id = 'terra-row-menu';
        menu.className = 'fixed z-50 w-56 bg-surface-container-lowest rounded-xl shadow-xl border border-outline-variant/30 py-1 text-sm';
        const r = btn.getBoundingClientRect();
        menu.style.top = `${r.bottom + 4}px`;
        menu.style.right = `${Math.max(8, window.innerWidth - r.right)}px`;
        const item = (label, act) => `<button data-act="${act}" class="w-full text-left px-4 py-2 hover:bg-surface-container-low">${label}</button>`;
        menu.innerHTML =
          item('Définir comme Administrateur', 'ADMIN') +
          item('Définir comme Trésorier', 'TRESORIER') +
          item('Définir comme Membre', 'MEMBRE') +
          '<div class="border-t border-outline-variant/30 my-1"></div>' +
          item(active ? 'Désactiver le compte' : 'Activer le compte', active ? 'deactivate' : 'activate');
        document.body.appendChild(menu);
        const close = (ev) => { if (!menu.contains(ev.target)) { menu.remove(); document.removeEventListener('click', close); } };
        setTimeout(() => document.addEventListener('click', close), 0);
        menu.querySelectorAll('[data-act]').forEach((mi) =>
          mi.addEventListener('click', async () => {
            const act = mi.dataset.act;
            menu.remove();
            try {
              if (act === 'activate' || act === 'deactivate') {
                await window.TerraApi.patch(`/users/${id}/active`, { isActive: act === 'activate' });
                window.TerraUI?.toast('Statut mis à jour.');
              } else {
                await window.TerraApi.patch(`/users/${id}/role`, { role: act });
                window.TerraUI?.toast('Rôle mis à jour.');
              }
              await load();
            } catch (err) {
              window.TerraUI?.toast(err.status === 403 ? 'Action réservée à l\'administrateur.' : (err.message || 'Échec.'));
            }
          }),
        );
      });
    });
  }

  async function load() {
    const body = tbody();
    try {
      allUsers = await window.TerraApi.get('/users');
      render();
    } catch (e) {
      if (body) body.innerHTML = `<tr><td colspan="6" class="px-6 py-10 text-center text-on-surface-variant">${e.status === 403 ? 'Accès réservé aux trésoriers et administrateurs.' : 'Échec du chargement.'}</td></tr>`;
    }
  }

  // ── Modale d'ajout ──
  const INPUT = 'w-full bg-surface-container-low border-outline-variant/30 rounded-xl py-2.5 px-3 focus:ring-primary focus:border-primary';
  function openAddModal() {
    if (document.getElementById('terra-add-member')) return;
    const o = document.createElement('div');
    o.id = 'terra-add-member';
    o.className = 'fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4';
    o.innerHTML = `
      <div class="bg-surface-container-lowest rounded-xl shadow-xl w-full max-w-md p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <h3 class="text-xl font-headline font-bold text-on-surface">Ajouter un membre</h3>
        <form class="space-y-3">
          <div class="flex items-center gap-4">
            <div class="relative w-16 h-16 shrink-0">
              <img data-avatar-preview class="w-16 h-16 rounded-full object-cover bg-surface-container-high ring-2 ring-primary-fixed hidden" alt=""/>
              <div data-avatar-placeholder class="w-16 h-16 rounded-full bg-surface-container-high ring-2 ring-primary-fixed flex items-center justify-center text-on-surface-variant">
                <span translate="no" class="material-symbols-outlined">person</span>
              </div>
            </div>
            <div>
              <button type="button" data-avatar-btn class="px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/30 text-sm font-bold text-primary hover:bg-surface-container-high transition-colors flex items-center gap-2">
                <span translate="no" class="material-symbols-outlined text-sm">photo_camera</span>Photo (optionnel)
              </button>
              <input data-avatar-input type="file" accept="image/png,image/jpeg,image/webp" class="hidden"/>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <input name="firstName" required placeholder="Prénom" class="${INPUT}"/>
            <input name="lastName" required placeholder="Nom" class="${INPUT}"/>
          </div>
          <input name="email" type="email" required placeholder="E-mail" class="${INPUT}"/>
          <input name="password" type="text" required minlength="8" placeholder="Mot de passe (min. 8)" class="${INPUT}"/>
          <select name="role" class="${INPUT}"><option value="MEMBRE">Membre</option><option value="TRESORIER">Trésorier</option><option value="ADMIN">Administrateur</option></select>
          <p data-error class="hidden text-sm text-on-error-container bg-error-container rounded-lg px-3 py-2"></p>
          <div class="flex justify-end gap-2">
            <button type="button" data-cancel class="px-4 py-2 rounded-xl font-bold text-on-surface-variant hover:bg-surface-container-high">Annuler</button>
            <button type="submit" class="px-5 py-2 rounded-xl font-bold bg-primary text-on-primary hover:opacity-90 active:scale-95">Créer</button>
          </div>
        </form>
      </div>`;
    document.body.appendChild(o);
    const close = () => o.remove();
    o.addEventListener('click', (e) => { if (e.target === o || e.target.closest('[data-cancel]')) close(); });

    // Photo de profil (optionnelle) : redimensionnée côté client en data URL.
    let avatarDataUrl = null;
    const avatarInput = o.querySelector('[data-avatar-input]');
    const avatarPreview = o.querySelector('[data-avatar-preview]');
    const avatarPlaceholder = o.querySelector('[data-avatar-placeholder]');
    o.querySelector('[data-avatar-btn]').addEventListener('click', () => avatarInput.click());
    avatarInput.addEventListener('change', async () => {
      const file = avatarInput.files && avatarInput.files[0];
      if (!file) return;
      if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) {
        window.TerraUI?.toast('Format non supporté (PNG, JPG, WEBP).');
        return;
      }
      try {
        avatarDataUrl = await resizeImage(file, 256);
        avatarPreview.src = avatarDataUrl;
        avatarPreview.classList.remove('hidden');
        avatarPlaceholder.classList.add('hidden');
      } catch (e) {
        window.TerraUI?.toast('Image invalide.');
      }
    });

    o.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target;
      const err = o.querySelector('[data-error]');
      const btn = f.querySelector('button[type="submit"]');
      err.classList.add('hidden');
      btn.disabled = true;
      try {
        const payload = {
          firstName: f.firstName.value.trim(), lastName: f.lastName.value.trim(),
          email: f.email.value.trim(), password: f.password.value, role: f.role.value,
        };
        if (avatarDataUrl) payload.avatar = avatarDataUrl;
        await window.TerraApi.post('/users', payload);
        close();
        await load();
        window.TerraUI?.toast('Membre ajouté.');
      } catch (e2) {
        err.textContent = e2.status === 403 ? 'Action réservée aux trésoriers/administrateurs.' : (e2.message || 'Échec de la création.');
        err.classList.remove('hidden');
        btn.disabled = false;
      }
    });
  }

  // Redimensionne/compresse une image côté client → data URL JPEG (recadrage centré).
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

  function exportPdf() {
    const list = filtered();
    if (!list.length || !window.TerraImage) return;
    window.TerraImage.table({
      title: 'Membres — Terra Tontine',
      columns: ['Nom', 'E-mail', 'Rôle', 'Fiabilité', 'Statut'],
      rows: list.map((u) => [`${u.firstName} ${u.lastName}`, u.email, ROLE_LABELS[u.role] || u.role, `${u.reliabilityScore}%`, u.isActive ? 'Actif' : 'Inactif']),
      filename: 'membres-terra-tontine.pdf',
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    let me;
    try { me = await window.TerraApi.me(); } catch (e) { return; }
    // Seuls Admin/Trésorier gèrent les membres (un membre ne crée pas de membre).
    const canManage = me.role === 'ADMIN' || me.role === 'TRESORIER';

    // Onglets de filtre (par texte)
    const TABS = { 'Tous les membres': 'all', 'Actifs uniquement': 'active', 'Haute fiabilité': 'high', 'Nouvelles adhésions': 'new' };
    const tabButtons = [...document.querySelectorAll('button')].filter((b) => TABS[label(b)] !== undefined);
    tabButtons.forEach((b) => {
      b.dataset.wired = '1';
      b.addEventListener('click', () => {
        currentFilter = TABS[label(b)];
        tabButtons.forEach((x) => x.className = 'px-4 py-2 hover:bg-surface-container-high rounded-full text-sm text-on-surface-variant whitespace-nowrap');
        b.className = 'px-4 py-2 bg-secondary-container text-on-secondary-container rounded-full text-sm font-bold whitespace-nowrap';
        render();
      });
    });

    // Boutons par texte
    document.querySelectorAll('button').forEach((b) => {
      const t = label(b);
      if (t === 'Ajouter un membre') {
        b.dataset.wired = '1';
        if (canManage) b.addEventListener('click', openAddModal);
        else b.classList.add('hidden'); // masqué pour un simple membre
      }
      else if (t === 'Exporter') { b.dataset.wired = '1'; b.addEventListener('click', exportPdf); }
      else if (t === 'Filtres') {
        b.dataset.wired = '1';
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          document.getElementById('terra-role-menu')?.remove();
          const menu = document.createElement('div');
          menu.id = 'terra-role-menu';
          menu.className = 'fixed z-50 w-48 bg-surface-container-lowest rounded-xl shadow-xl border border-outline-variant/30 py-1 text-sm';
          const r = b.getBoundingClientRect();
          menu.style.top = `${r.bottom + 4}px`;
          menu.style.left = `${r.left}px`;
          const it = (l, fk) => `<button data-fk="${fk}" class="w-full text-left px-4 py-2 hover:bg-surface-container-low">${l}</button>`;
          menu.innerHTML = it('Tous', 'all') + it('Administrateurs', 'role:ADMIN') + it('Trésoriers', 'role:TRESORIER') + it('Membres', 'role:MEMBRE');
          document.body.appendChild(menu);
          const close = (ev) => { if (!menu.contains(ev.target)) { menu.remove(); document.removeEventListener('click', close); } };
          setTimeout(() => document.addEventListener('click', close), 0);
          menu.querySelectorAll('[data-fk]').forEach((mi) => mi.addEventListener('click', () => { currentFilter = mi.dataset.fk; menu.remove(); render(); }));
        });
      }
    });

    load();
  });
})();
