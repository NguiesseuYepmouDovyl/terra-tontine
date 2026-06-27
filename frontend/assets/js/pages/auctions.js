/**
 * Terra Tontine — Page Enchères & Tirages.
 * Charge la première enchère ouverte via /auctions et /auctions/:id,
 * affiche les offres et permet d'enchérir (POST /auctions/:id/bids).
 */
(function () {
  const fmt = (v) =>
    new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'XAF', maximumFractionDigits: 0 }).format(Number(v) || 0);
  const $ = (id) => document.getElementById(id);
  const initials = (f, l) => `${(f || '?')[0]}${(l || '')[0] || ''}`.toUpperCase();
  const esc = (v) => window.TerraUtil.esc(v);

  let currentAuctionId = null;

  function bidRow(bid, highest) {
    const u = bid.user || {};
    const cls = highest
      ? 'bg-primary-container/30 border border-primary/20'
      : 'bg-surface/50 border border-outline-variant/30 opacity-70';
    return `
      <div class="${cls} rounded-xl p-4 flex justify-between items-center transition-all">
        <div class="flex items-center gap-4">
          <div class="w-12 h-12 rounded-full bg-primary-fixed flex items-center justify-center font-bold text-on-primary-container">${initials(u.firstName, u.lastName)}</div>
          <div>
            <p class="font-bold">${esc(u.firstName) || 'Membre'} ${esc(u.lastName)}</p>
            <p class="text-xs text-on-surface-variant">${highest ? 'Enchère actuelle' : 'Enchère précédente'}</p>
          </div>
        </div>
        <div class="text-right">
          <p class="text-2xl font-headline font-bold ${highest ? 'text-primary' : ''}">${fmt(bid.amount)}</p>
        </div>
      </div>`;
  }

  async function loadAuction() {
    const list = $('bid-list');
    try {
      const auctions = await window.TerraApi.get('/auctions');
      const open = auctions.find((a) => a.status === 'OPEN') || auctions[0];
      if (!open) {
        if (list) list.innerHTML = '<p class="text-center text-on-surface-variant py-6">Aucune enchère en cours.</p>';
        if ($('bid-submit')) $('bid-submit').disabled = true;
        return;
      }
      currentAuctionId = open.id;
      const detail = await window.TerraApi.get(`/auctions/${open.id}`);
      const bids = detail.bids || [];
      if ($('auction-pot')) $('auction-pot').textContent = fmt(bids[0]?.amount ?? detail.minBid);
      if (list) {
        list.innerHTML = bids.length
          ? bids.map((b, i) => bidRow(b, i === 0)).join('')
          : `<p class="text-center text-on-surface-variant py-6">Aucune offre — soyez le premier (min. ${fmt(detail.minBid)}).</p>`;
      }
      renderMembers(detail.cycleId, bids);
    } catch (e) {
      if (list) list.innerHTML = '<p class="text-center text-on-surface-variant py-6">Échec du chargement.</p>';
    }
  }

  // Statut des membres du cycle lié à l'enchère.
  async function renderMembers(cycleId, bids) {
    const host = $('auction-members');
    if (!host || !cycleId) return;
    let cycle;
    try {
      cycle = await window.TerraApi.get(`/cycles/${cycleId}`);
    } catch (e) {
      host.innerHTML = '<p class="text-sm text-on-surface-variant col-span-full">Membres indisponibles.</p>';
      return;
    }
    const members = cycle.memberships || [];
    if (!members.length) {
      host.innerHTML = '<p class="text-sm text-on-surface-variant col-span-full">Aucun membre.</p>';
      return;
    }
    const bidderIds = new Set((bids || []).map((b) => b.userId));
    host.innerHTML = members
      .map((m) => {
        const u = m.user || {};
        let badge;
        if (bidderIds.has(m.userId)) badge = '<span class="text-[10px] bg-primary text-on-primary px-2 py-0.5 rounded-full mt-1">Enchérisseur</span>';
        else if (m.hasReceivedPayout) badge = '<span class="text-[10px] bg-secondary-fixed text-on-secondary-container px-2 py-0.5 rounded-full mt-1">Déjà servi</span>';
        else badge = '<span class="text-[10px] bg-primary-fixed text-primary px-2 py-0.5 rounded-full mt-1">Éligible</span>';
        return `
          <div class="bg-surface p-4 rounded-xl border border-outline-variant/10 text-center flex flex-col items-center">
            <div class="w-12 h-12 rounded-full bg-primary-fixed flex items-center justify-center font-bold text-on-primary-container mb-3">${initials(u.firstName, u.lastName)}</div>
            <p class="font-bold text-sm">${esc(u.firstName)} ${esc((u.lastName || '').charAt(0))}.</p>
            ${badge}
          </div>`;
      })
      .join('');
  }

  document.addEventListener('DOMContentLoaded', async () => {
    try {
      await window.TerraApi.me();
    } catch (e) {
      return;
    }
    await loadAuction();

    $('bid-submit')?.addEventListener('click', async () => {
      const amount = parseFloat($('bid-amount')?.value) || 0;
      if (!currentAuctionId) return;
      if (amount < 1) {
        alert('Veuillez saisir un montant.');
        return;
      }
      try {
        await window.TerraApi.post(`/auctions/${currentAuctionId}/bids`, { amount });
        if ($('bid-amount')) $('bid-amount').value = '';
        await loadAuction();
      } catch (err) {
        alert(err.message || 'Enchère refusée.');
      }
    });
  });
})();
