/**
 * Terra Tontine — Gestion du thème clair/sombre.
 * - Applique le thème mémorisé (localStorage 'terra_theme').
 * - Fournit window.TerraTheme.toggle().
 * - Rend un interrupteur stylé : dans [data-theme-host] si présent (sidebar), sinon flottant.
 */
(function () {
  const KEY = 'terra_theme';

  function current() {
    return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light';
  }

  function apply(theme) {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }

  function updateToggle() {
    const dark = current() === 'dark';
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      const knob = btn.querySelector('[data-knob]');
      const icon = btn.querySelector('[data-knob] .material-symbols-outlined');
      if (knob) knob.style.transform = dark ? 'translateX(1.75rem)' : 'translateX(0)';
      if (icon) icon.textContent = dark ? 'dark_mode' : 'light_mode';
      btn.setAttribute('aria-checked', String(dark));
      btn.title = dark ? 'Passer en thème clair' : 'Passer en thème sombre';
    });
  }

  function toggle() {
    const next = current() === 'dark' ? 'light' : 'dark';
    localStorage.setItem(KEY, next);
    apply(next);
    updateToggle();
  }

  function buildToggle() {
    const btn = document.createElement('button');
    btn.setAttribute('data-theme-toggle', '');
    btn.setAttribute('role', 'switch');
    btn.className =
      'relative w-14 h-7 rounded-full bg-surface-container-highest border border-outline-variant/40 transition-colors shrink-0';
    btn.innerHTML = `
      <span data-knob class="absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-primary text-on-primary flex items-center justify-center shadow transition-transform duration-300">
        <span translate="no" class="material-symbols-outlined" style="font-size:16px">light_mode</span>
      </span>`;
    btn.addEventListener('click', toggle);
    return btn;
  }

  // Applique immédiatement (le script <head> a déjà évité le flash au tout premier rendu)
  apply(current());

  document.addEventListener('DOMContentLoaded', () => {
    const host = document.querySelector('[data-theme-host]');
    if (host) {
      const wrap = document.createElement('div');
      wrap.className = 'flex items-center justify-between px-4 py-2 text-sm text-on-surface-variant';
      wrap.innerHTML = '<span class="flex items-center gap-3"><span translate="no" class="material-symbols-outlined">contrast</span>Thème</span>';
      wrap.appendChild(buildToggle());
      host.appendChild(wrap);
    } else {
      // Page sans sidebar (login) : toggle flottant
      const fab = buildToggle();
      fab.classList.add('fixed', 'top-5', 'right-5', 'z-50', 'shadow-md');
      document.body.appendChild(fab);
    }
    updateToggle();
  });

  window.TerraTheme = { apply, toggle, current };
})();
