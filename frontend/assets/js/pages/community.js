/**
 * Terra Tontine — Vie Communautaire : publications (PV), assemblées et votes.
 */
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (v) => window.TerraUtil.esc(v);
  const bindData = (k, v) => document.querySelectorAll(`[data-bind="${k}"]`).forEach((el) => (el.textContent = v));
  const MONTHS = ['JAN', 'FÉV', 'MAR', 'AVR', 'MAI', 'JUIN', 'JUIL', 'AOÛT', 'SEP', 'OCT', 'NOV', 'DÉC'];
  const INPUT = 'w-full bg-surface-container-low border-outline-variant/30 rounded-xl py-2.5 px-3 focus:ring-primary focus:border-primary';

  // ─────────────── Publications (PV) ───────────────
  function postCard(p) {
    const date = new Date(p.createdAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
    const author = p.author ? `${esc(p.author.firstName)} ${esc(p.author.lastName)}` : 'Membre';
    const comments = p._count ? p._count.comments : 0;
    return `
      <div class="group bg-surface p-5 rounded-xl hover:shadow-lg transition-all cursor-pointer border border-outline-variant/10 flex gap-4 items-start">
        <div class="bg-primary/10 p-3 rounded-lg text-primary">
          <span translate="no" class="material-symbols-outlined" style="font-variation-settings: 'FILL' 1;">article</span>
        </div>
        <div class="flex-1 min-w-0">
          <h5 class="font-bold text-on-background group-hover:text-primary transition-colors truncate">${esc(p.title)}</h5>
          <p class="text-xs text-on-surface-variant mt-1">${author} • ${date}</p>
          <div class="mt-3 flex gap-2">
            <span class="text-[10px] px-2 py-0.5 bg-secondary-container text-on-secondary-container rounded-full font-bold">${comments} commentaire(s)</span>
            ${p.pinned ? '<span class="text-[10px] px-2 py-0.5 bg-tertiary-container text-on-tertiary-container rounded-full font-bold">Épinglé</span>' : ''}
          </div>
        </div>
      </div>`;
  }

  async function loadPosts() {
    const grid = $('posts-grid');
    if (!grid) return;
    try {
      const posts = await window.TerraApi.get('/community/posts');
      grid.innerHTML = posts.length
        ? posts.map(postCard).join('')
        : '<p class="col-span-full text-center text-on-surface-variant py-8">Aucune publication pour le moment.</p>';
      bindData('statPosts', posts.length);
    } catch (e) {
      grid.innerHTML = '<p class="col-span-full text-center text-on-surface-variant py-8">Échec du chargement des publications.</p>';
    }
  }

  // ─────────────── Assemblées ───────────────
  function meetingCard(m) {
    const d = new Date(m.scheduledAt);
    const time = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const loc = m.location ? esc(m.location) : 'À préciser';
    const btn = m.attending
      ? `<button data-attend="${m.id}" class="px-4 py-2 bg-primary text-on-primary rounded-lg font-bold text-sm shrink-0">Présent ✓</button>`
      : `<button data-attend="${m.id}" class="px-4 py-2 bg-primary-container text-on-primary-container rounded-lg font-bold text-sm shrink-0">Confirmer</button>`;
    return `
      <div class="flex items-center gap-6 p-4 bg-surface rounded-lg hover:shadow-md transition-shadow group">
        <div class="flex flex-col items-center justify-center bg-secondary-container text-on-secondary-container rounded-lg w-16 h-16 shrink-0">
          <span class="text-xs font-bold uppercase tracking-wider">${MONTHS[d.getMonth()]}</span>
          <span class="text-2xl font-headline font-bold leading-none">${String(d.getDate()).padStart(2, '0')}</span>
        </div>
        <div class="flex-1 min-w-0">
          <h4 class="font-headline font-bold text-lg group-hover:text-primary transition-colors truncate">${esc(m.title)}</h4>
          <p class="text-sm text-on-surface-variant flex items-center gap-1 flex-wrap">
            <span translate="no" class="material-symbols-outlined text-xs">schedule</span> ${time} • <span translate="no" class="material-symbols-outlined text-xs">location_on</span> ${loc}
          </p>
          <p class="text-xs text-on-surface-variant mt-0.5">${m.attendeeCount} participant${m.attendeeCount > 1 ? 's' : ''}</p>
        </div>
        ${btn}
      </div>`;
  }

  async function loadMeetings() {
    const host = $('meetings-list');
    if (!host) return;
    try {
      const meetings = await window.TerraApi.get('/community/meetings');
      host.innerHTML = meetings.length
        ? meetings.map(meetingCard).join('')
        : '<p class="text-sm text-on-surface-variant py-4">Aucune assemblée planifiée.</p>';
      host.querySelectorAll('[data-attend]').forEach((btn) =>
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          try {
            await window.TerraApi.post(`/community/meetings/${btn.dataset.attend}/attend`, {});
            await loadMeetings();
          } catch (e) {
            btn.disabled = false;
            window.TerraUI?.toast(e.message || 'Échec.');
          }
        }),
      );
      bindData('statMeetings', meetings.length);
    } catch (e) {
      host.innerHTML = '<p class="text-sm text-on-surface-variant py-4">Chargement impossible.</p>';
    }
  }

  // ─────────────── Votes ───────────────
  function pollCard(p) {
    const total = p.totalVotes || 0;
    const closed = p.status !== 'OPEN';
    const opts = p.options
      .map((o) => {
        const pct = total ? Math.round((o.votes / total) * 100) : 0;
        const mine = p.myOptionId === o.id;
        return `
          <button ${closed ? 'disabled' : `data-vote="${p.id}" data-option="${o.id}"`} class="w-full text-left p-3 rounded-lg ${mine ? 'border-2 border-primary bg-white' : 'border border-on-tertiary-container/20 hover:bg-white/40'} transition-colors flex justify-between items-center overflow-hidden relative ${closed ? 'cursor-default opacity-90' : ''}">
            <div class="absolute inset-0 ${mine ? 'bg-primary/10' : 'bg-tertiary/5'}" style="width:${pct}%"></div>
            <span class="relative z-10 font-bold ${mine ? 'text-primary' : ''}">${esc(o.label)}</span>
            <span class="relative z-10 text-xs ${mine ? 'text-primary font-bold' : ''}">${pct}%</span>
          </button>`;
      })
      .join('');
    return `
      <div class="bg-white/40 rounded-xl p-4 backdrop-blur-sm">
        <p class="text-xs font-bold uppercase tracking-widest mb-2 text-tertiary">${closed ? 'Vote clôturé' : 'Vote en cours'}</p>
        <h4 class="font-bold leading-snug mb-4">${esc(p.question)}</h4>
        <div class="space-y-3">${opts}</div>
        <p class="text-[10px] mt-3 text-on-tertiary-container/60 text-center italic">${total} vote${total > 1 ? 's' : ''} exprimé${total > 1 ? 's' : ''}${p.myOptionId ? ' • Vous avez voté' : ''}</p>
      </div>`;
  }

  async function loadPolls() {
    const host = $('polls-list');
    if (!host) return;
    try {
      const polls = await window.TerraApi.get('/community/polls');
      host.innerHTML = polls.length
        ? polls.map(pollCard).join('')
        : '<p class="text-sm py-4 text-center text-on-tertiary-container/70">Aucun vote en cours.</p>';
      host.querySelectorAll('[data-vote]').forEach((btn) =>
        btn.addEventListener('click', async () => {
          try {
            await window.TerraApi.post(`/community/polls/${btn.dataset.vote}/vote`, { optionId: btn.dataset.option });
            window.TerraUI?.toast('Vote enregistré.');
            await loadPolls();
          } catch (e) {
            window.TerraUI?.toast(e.message || 'Échec du vote.');
          }
        }),
      );
      bindData('statPolls', polls.length);
      bindData('statBallots', polls.reduce((s, p) => s + (p.totalVotes || 0), 0));
    } catch (e) {
      host.innerHTML = '<p class="text-sm py-4 text-center">Chargement impossible.</p>';
    }
  }

  // ─────────────── Modale générique ───────────────
  function modal(title, innerHtml, onSubmit) {
    const o = document.createElement('div');
    o.className = 'fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4';
    o.innerHTML = `
      <div class="bg-surface-container-lowest rounded-xl shadow-xl w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <h3 class="text-xl font-headline font-bold text-on-surface">${title}</h3>
        <form class="space-y-3">
          ${innerHtml}
          <p data-error class="hidden text-sm text-on-error-container bg-error-container rounded-lg px-3 py-2"></p>
          <div class="flex justify-end gap-2 pt-1">
            <button type="button" data-cancel class="px-4 py-2 rounded-xl font-bold text-on-surface-variant hover:bg-surface-container-high">Annuler</button>
            <button type="submit" class="px-5 py-2 rounded-xl font-bold bg-primary text-on-primary hover:opacity-90 active:scale-95">Créer</button>
          </div>
        </form>
      </div>`;
    document.body.appendChild(o);
    const close = () => o.remove();
    o.addEventListener('click', (e) => { if (e.target === o || e.target.closest('[data-cancel]')) close(); });
    o.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = o.querySelector('[data-error]');
      const btn = e.target.querySelector('button[type="submit"]');
      err.classList.add('hidden');
      btn.disabled = true;
      try {
        await onSubmit(e.target);
        close();
      } catch (e2) {
        err.textContent = e2.status === 403 ? 'Action réservée aux trésoriers/administrateurs.' : (e2.message || 'Échec.');
        err.classList.remove('hidden');
        btn.disabled = false;
      }
    });
    return o;
  }

  function openMeetingModal() {
    modal(
      'Nouvelle assemblée',
      `<input name="title" required minlength="2" placeholder="Titre (ex. AG trimestrielle)" class="${INPUT}"/>
       <input name="scheduledAt" type="datetime-local" required class="${INPUT}"/>
       <input name="location" placeholder="Lieu (optionnel)" class="${INPUT}"/>
       <textarea name="description" rows="2" placeholder="Ordre du jour (optionnel)" class="${INPUT}"></textarea>`,
      async (f) => {
        await window.TerraApi.post('/community/meetings', {
          title: f.title.value.trim(),
          scheduledAt: new Date(f.scheduledAt.value).toISOString(),
          location: f.location.value.trim() || undefined,
          description: f.description.value.trim() || undefined,
        });
        window.TerraUI?.toast('Assemblée planifiée.');
        await loadMeetings();
      },
    );
  }

  function openPollModal() {
    modal(
      'Lancer un vote',
      `<input name="question" required minlength="2" placeholder="Question soumise au vote" class="${INPUT}"/>
       <input name="opt1" required placeholder="Option 1" class="${INPUT}"/>
       <input name="opt2" required placeholder="Option 2" class="${INPUT}"/>
       <input name="opt3" placeholder="Option 3 (optionnel)" class="${INPUT}"/>
       <input name="opt4" placeholder="Option 4 (optionnel)" class="${INPUT}"/>`,
      async (f) => {
        const options = ['opt1', 'opt2', 'opt3', 'opt4']
          .map((n) => f[n].value.trim())
          .filter(Boolean);
        if (options.length < 2) throw new Error('Au moins deux options sont requises.');
        await window.TerraApi.post('/community/polls', { question: f.question.value.trim(), options });
        window.TerraUI?.toast('Vote lancé.');
        await loadPolls();
      },
    );
  }

  // ─────────────── Publier un PV (modale) ───────────────
  function openPostModal() {
    if (document.getElementById('terra-post-modal')) return;
    const o = modal(
      'Nouvelle publication',
      `<input name="title" required minlength="2" placeholder="Titre" class="${INPUT}"/>
       <textarea name="content" required rows="5" placeholder="Contenu du compte rendu…" class="${INPUT}"></textarea>`,
      async (f) => {
        await window.TerraApi.post('/community/posts', { title: f.title.value.trim(), content: f.content.value.trim() });
        window.TerraUI?.toast('Publication ajoutée.');
        await loadPosts();
      },
    );
    o.id = 'terra-post-modal';
  }

  document.addEventListener('DOMContentLoaded', async () => {
    let me;
    try { me = await window.TerraApi.me(); } catch (e) { return; }
    const canManage = me.role === 'ADMIN' || me.role === 'TRESORIER';

    loadPosts();
    loadMeetings();
    loadPolls();

    document.querySelector('[data-action="new-post"]')?.addEventListener('click', openPostModal);

    const newMeetingBtn = document.querySelector('[data-action="new-meeting"]');
    if (newMeetingBtn && canManage) {
      newMeetingBtn.classList.remove('hidden');
      newMeetingBtn.addEventListener('click', openMeetingModal);
    }
    const newPollBtn = document.querySelector('[data-action="new-poll"]');
    if (newPollBtn && canManage) {
      newPollBtn.classList.remove('hidden');
      newPollBtn.addEventListener('click', openPollModal);
    }
  });
})();
