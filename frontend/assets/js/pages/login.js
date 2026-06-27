/**
 * Terra Tontine — Logique de la page de connexion.
 * Branche le formulaire sur TerraApi.login() puis redirige vers le tableau de bord.
 */
document.addEventListener('DOMContentLoaded', () => {
  const form = document.querySelector('form');
  if (!form) return;

  // « Se souvenir de moi » : pré-remplit l'email mémorisé au chargement.
  const emailInput = form.querySelector('#email');
  const rememberBox = form.querySelector('#remember');
  const REMEMBER_KEY = 'terra_remember_email';
  try {
    const saved = localStorage.getItem(REMEMBER_KEY);
    if (saved && emailInput) {
      emailInput.value = saved;
      if (rememberBox) rememberBox.checked = true;
    }
  } catch (e) {
    /* localStorage indisponible */
  }

  // « Oublié ? » : les comptes (et mots de passe) sont gérés par un administrateur.
  document.getElementById('forgot-link')?.addEventListener('click', (e) => {
    e.preventDefault();
    window.TerraUI?.toast('Contactez un administrateur de votre tontine pour réinitialiser votre mot de passe.');
  });

  // Zone de message d'erreur
  let errorBox = document.getElementById('login-error');
  if (!errorBox) {
    errorBox = document.createElement('p');
    errorBox.id = 'login-error';
    errorBox.className = 'hidden text-sm text-on-error-container bg-error-container rounded-lg px-4 py-3';
    form.prepend(errorBox);
  }

  const submitBtn = form.querySelector('button[type="submit"]');
  const originalBtn = submitBtn ? submitBtn.innerHTML : '';

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorBox.classList.add('hidden');

    const email = form.querySelector('#email')?.value.trim();
    const password = form.querySelector('#password')?.value;
    if (!email || !password) {
      errorBox.textContent = 'Veuillez renseigner votre identifiant et votre mot de passe.';
      errorBox.classList.remove('hidden');
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML =
        '<span translate="no" class="material-symbols-outlined animate-spin">progress_activity</span> Connexion…';
    }

    try {
      // Mémorise (ou oublie) l'email selon la case cochée.
      try {
        if (rememberBox && rememberBox.checked) localStorage.setItem(REMEMBER_KEY, email);
        else localStorage.removeItem(REMEMBER_KEY);
      } catch (e) {
        /* ignore */
      }

      await window.TerraApi.login(email, password);
      window.location.href = 'dashboard.html';
    } catch (err) {
      errorBox.textContent =
        err.status === 401
          ? 'Identifiants incorrects. Veuillez réessayer.'
          : err.message || 'Une erreur est survenue. Réessayez plus tard.';
      errorBox.classList.remove('hidden');
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalBtn;
      }
    }
  });
});
