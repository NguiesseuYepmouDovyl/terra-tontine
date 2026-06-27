/**
 * Terra Tontine — Client API partagé.
 *
 * - Envoie toujours les cookies (credentials: 'include') → JWT en HttpOnly.
 * - Réessaie automatiquement une fois après un 401 en appelant /auth/refresh.
 * - Expose window.TerraApi.
 */
(function () {
  const BASE_URL = (window.TERRA_API_URL || 'http://localhost:3000') + '/api';

  let refreshing = null;

  async function refresh() {
    // Mutualise les refresh concurrents
    if (!refreshing) {
      refreshing = fetch(`${BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      }).finally(() => {
        const p = refreshing;
        // libère après résolution
        Promise.resolve(p).finally(() => (refreshing = null));
      });
    }
    const res = await refreshing;
    return res.ok;
  }

  async function request(path, options = {}, _retried = false) {
    const res = await fetch(`${BASE_URL}${path}`, {
      ...options,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });

    // On rafraîchit sur 401 sauf pour login/refresh/logout (évite les boucles).
    const noRefresh = /\/auth\/(login|refresh|logout)$/.test(path);
    if (res.status === 401 && !_retried && !noRefresh) {
      const ok = await refresh();
      if (ok) return request(path, options, true);
      // refresh échoué → retour au login
      if (!location.pathname.endsWith('login.html')) {
        window.location.href = 'login.html';
      }
    }

    const isJson = (res.headers.get('content-type') || '').includes('application/json');
    const body = isJson ? await res.json().catch(() => null) : await res.text();
    if (!res.ok) {
      throw Object.assign(new Error((body && body.message) || res.statusText), {
        status: res.status,
        body,
      });
    }
    return body;
  }

  const TerraApi = {
    baseUrl: BASE_URL,
    get: (p) => request(p),
    post: (p, data) => request(p, { method: 'POST', body: JSON.stringify(data) }),
    patch: (p, data) => request(p, { method: 'PATCH', body: JSON.stringify(data) }),
    put: (p, data) => request(p, { method: 'PUT', body: JSON.stringify(data) }),
    del: (p) => request(p, { method: 'DELETE' }),

    async login(email, password) {
      const data = await request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      if (data && data.user && data.user.role) {
        localStorage.setItem('terra_role', data.user.role);
        window.TerraAuth = data.user;
      }
      return data;
    },

    async me() {
      const user = await request('/auth/me');
      if (user) {
        window.TerraAuth = user;
        if (user.role) localStorage.setItem('terra_role', user.role);
      }
      return user;
    },

    async logout() {
      try {
        await request('/auth/logout', { method: 'POST' });
      } finally {
        localStorage.removeItem('terra_role');
        delete window.TerraAuth;
      }
    },
  };

  window.TerraApi = TerraApi;
})();

/* ─── UI partagée : notifications (toasts) + filet pour les boutons non câblés ─── */
(function () {
  function toast(message) {
    let host = document.getElementById('terra-toast-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'terra-toast-host';
      host.className = 'fixed bottom-6 right-6 z-50 flex flex-col gap-2';
      document.body.appendChild(host);
    }
    const el = document.createElement('div');
    el.className =
      'px-4 py-3 rounded-xl shadow-lg text-sm font-bold text-on-surface bg-surface-container-lowest border border-outline-variant/30';
    el.textContent = message;
    host.appendChild(el);
    setTimeout(() => {
      el.style.transition = 'opacity .4s';
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 400);
    }, 2600);
  }
  // Échappement HTML — à utiliser pour toute donnée utilisateur insérée via innerHTML (anti-XSS).
  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[ch]));
  }
  window.TerraUtil = { esc };
  window.TerraUI = { toast };

  // Actions génériques (impression).
  document.addEventListener('click', (e) => {
    const printBtn = e.target.closest('[data-action="print"]');
    if (printBtn) { e.preventDefault(); window.print(); }
  });

  // Aucun bouton/lien ne doit sembler « mort » : ceux non câblés affichent un message.
  document.addEventListener('click', (e) => {
    const el = e.target.closest('button, a[href="#"]');
    if (!el) return;
    if (el.tagName === 'A' && el.getAttribute('href') !== '#') return;
    if (el.id || el.type === 'submit') return;
    if (el.dataset && Object.keys(el.dataset).length) return; // déjà géré (data-action, data-waive…)
    if (el.closest('form')) return;
    e.preventDefault();
    toast('Fonctionnalité bientôt disponible.');
  });

  // ── Notifications (cloche) : menu déroulant des cotisations dues ──
  function iconText(btn) {
    return btn.querySelector('.material-symbols-outlined')?.textContent.trim();
  }
  document.addEventListener('DOMContentLoaded', () => {
    const bells = [...document.querySelectorAll('button')].filter((b) => iconText(b) === 'notifications');
    if (!bells.length) return;
    let panel = null;
    const close = () => { if (panel) { panel.remove(); panel = null; document.removeEventListener('click', onOutside); } };
    const onOutside = (e) => { if (panel && !panel.contains(e.target)) close(); };

    async function open(anchor) {
      close();
      panel = document.createElement('div');
      panel.className =
        'fixed z-50 w-80 max-h-96 overflow-y-auto bg-surface-container-lowest rounded-xl shadow-xl border border-outline-variant/30 p-2';
      const r = anchor.getBoundingClientRect();
      panel.style.top = `${r.bottom + 8}px`;
      panel.style.right = `${Math.max(8, window.innerWidth - r.right)}px`;
      panel.innerHTML =
        '<p class="px-3 py-2 text-sm font-bold border-b border-outline-variant/30">Notifications</p>' +
        '<div data-n class="py-1"><p class="text-xs text-on-surface-variant px-3 py-4 text-center">Chargement…</p></div>';
      document.body.appendChild(panel);
      setTimeout(() => document.addEventListener('click', onOutside), 0);
      try {
        const list = await TerraApi.get('/cycles/contributions/mine');
        const due = list.filter((x) => x.status === 'PENDING' || x.status === 'LATE');
        const box = panel.querySelector('[data-n]');
        box.innerHTML = due.length
          ? due.slice(0, 8).map((x) => {
              const late = x.status === 'LATE';
              return `<a href="dashboard.html" class="block px-3 py-2 rounded-lg hover:bg-surface-container-low">
                <p class="text-sm font-medium ${late ? 'text-error' : ''}">${late ? 'Cotisation en retard' : 'Cotisation à payer'}</p>
                <p class="text-xs text-on-surface-variant">${esc(x.cycle && x.cycle.name)} • ${new Date(x.dueDate).toLocaleDateString('fr-FR')}</p>
              </a>`;
            }).join('')
          : '<p class="text-xs text-on-surface-variant px-3 py-6 text-center">Aucune notification.</p>';
      } catch (e) {
        const box = panel.querySelector('[data-n]');
        if (box) box.innerHTML = '<p class="text-xs text-on-surface-variant px-3 py-6 text-center">Aucune notification.</p>';
      }
    }

    bells.forEach((b) =>
      b.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        b.querySelector('.bg-error')?.classList.add('hidden'); // retire la pastille
        if (panel) close(); else open(b);
      }),
    );
  });
})();
