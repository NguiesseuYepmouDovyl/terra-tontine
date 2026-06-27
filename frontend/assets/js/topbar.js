/**
 * Terra Tontine — Renseigne le bloc utilisateur de la barre supérieure (et tout
 * [data-bind="userName/userRole/userAvatar"]) avec l'utilisateur connecté.
 * Chargé sur toutes les pages → cohérence du nom/rôle/photo partout.
 */
(function () {
  const ROLE = { ADMIN: 'Administrateur', TRESORIER: 'Trésorier', MEMBRE: 'Membre' };

  document.addEventListener('DOMContentLoaded', async () => {
    let me = window.TerraAuth;
    if (!me) {
      try {
        me = await window.TerraApi.me();
      } catch (e) {
        return; // non connecté → le client gère la redirection
      }
    }
    const set = (k, v) =>
      document.querySelectorAll(`[data-bind="${k}"]`).forEach((el) => {
        el.textContent = v;
      });
    set('userName', `${me.firstName} ${me.lastName}`);
    set('userRole', ROLE[me.role] || me.role);
    if (me.avatarUrl) {
      document.querySelectorAll('img[data-bind="userAvatar"]').forEach((img) => {
        img.src = me.avatarUrl;
      });
    }
  });
})();
