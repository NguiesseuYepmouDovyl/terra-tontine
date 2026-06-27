/**
 * Terra Tontine — Internationalisation FR ⇆ EN.
 * Langue source = français. En mode EN, on traduit les nœuds texte via un dictionnaire
 * (FR → EN) et on restaure le français en repassant en FR. Un MutationObserver couvre
 * le contenu injecté dynamiquement (tableaux rendus par JS).
 */
(function () {
  const KEY = 'terra_lang';

  // Dictionnaire FR → EN (clé = texte français exact, après trim)
  const DICT = {
    // Sidebar / chrome
    'Tableau de bord': 'Dashboard', 'Membres': 'Members', 'Cycles': 'Cycles',
    'Rapports Financiers': 'Financial Reports', 'Prêts & Crédits': 'Loans & Credit',
    'Enchères & Tirages': 'Auctions & Draws', 'Caisse de Solidarité': 'Solidarity Fund',
    'Vie Communautaire': 'Community Life', 'Configuration': 'Settings',
    'Nouveau Cycle': 'New Cycle', 'Support': 'Support', 'Déconnexion': 'Logout',
    'Thème': 'Theme', 'Langue': 'Language', 'Épargne Communautaire': 'Community Savings',
    // Dashboard
    "Vue d'ensemble": 'Overview', 'Faire une cotisation': 'Make a contribution',
    'Trésorerie communautaire': 'Community treasury', 'Cycles actifs': 'Active cycles',
    'Prêts actifs': 'Active loans', 'Activité récente': 'Recent activity',
    "Croissance de l'épargne": 'Savings growth', 'Prochain bénéficiaire': 'Next Beneficiary',
    'Prochaine cotisation': 'Upcoming Contribution', 'Financé à 85 %': 'Funded at 85%',
    // Membres
    "Date d'inscription": 'Join Date', 'Inscription': 'Joined', 'Fiabilité': 'Reliability',
    'Rôle': 'Role', 'Statut': 'Status', 'Actions': 'Actions', 'Membre': 'Member',
    'Actif': 'Active', 'Inactif': 'Inactive', 'Administrateur': 'Administrator',
    'Trésorier': 'Treasurer', 'Scores de fiabilité des membres': 'Member Reliability Scores',
    'Inviter des partenaires': 'Invite Community Partners', 'Gérer les invitations': 'Manage partner invites',
    'En savoir plus sur le score': 'Learn more about scoring',
    // Prêts
    'Prêts et Crédits': 'Loans & Credit', 'Nouvelle Demande': 'New Request',
    'Montant souhaité (FCFA)': 'Desired amount (FCFA)', 'Durée du prêt': 'Loan term',
    "Motif de l'emprunt": 'Loan purpose', 'Soumettre la Demande': 'Submit Request',
    'Score de Confiance': 'Trust Score', 'Prêts Actifs': 'Active Loans',
    'Structure du Remboursement': 'Repayment Structure',
    'Calendrier de Remboursement': 'Repayment Calendar',
    "Taux d'intérêt (Communautaire)": 'Interest rate (Community)',
    'Mensualité estimée': 'Estimated monthly payment', 'Reste à payer': 'Remaining',
    'Progression': 'Progress', 'Échéance': 'Due date', 'Montant Initial': 'Initial amount',
    'En attente': 'Pending', 'Approuvé': 'Approved', 'En cours': 'Active',
    'Soldé': 'Repaid', 'En défaut': 'Defaulted', 'Rejeté': 'Rejected', 'En retard': 'Late', 'Payé': 'Paid',
    // Cycles
    'Chronologie annuelle du cycle': 'Annual Cycle Timeline', 'Objectif du cycle': 'Cycle Goal',
    'Fonds de réserve': 'Reserve Fund', 'Santé des membres': 'Member Health',
    'Participant': 'Participant', 'Cotisation': 'Contribution',
    // Rapports
    'Total des entrées': 'Total inflow', 'Total des sorties': 'Total outflow',
    'Solde net': 'Net balance', 'Type': 'Type', 'Voir': 'View', 'Système': 'System',
    'Cotisation': 'Contribution', 'Versement': 'Payout', 'Décaissement prêt': 'Loan disbursement',
    'Remboursement': 'Repayment', 'Pénalité': 'Penalty', 'Aide solidarité': 'Solidarity aid',
    'Enchère': 'Auction', 'VALIDÉ': 'VALIDATED',
    // Enchères
    'Enchères et Tirages': 'Auctions & Draws', 'Pot Actuel': 'Current Pot', 'En direct': 'Live',
    'Enchères Prioritaires': 'Priority Auctions', 'Temps restant': 'Time left',
    "Placer l'enchère": 'Place bid', 'Enchère actuelle': 'Current bid', 'Enchère précédente': 'Previous bid',
    // Solidarité
    'Solde de la caisse de solidarité': 'Solidarity fund balance',
    "Demandes d'aide récentes": 'Recent aid requests', 'Contribution spéciale': 'Special Contribution',
    'Nouveau versement': 'New Payout', 'Approuvée': 'Approved', 'Versée': 'Paid', 'Rejetée': 'Rejected',
    // Communauté
    'Prochaines Assemblées': 'Upcoming Meetings', "Voir tout l'agenda": 'View full agenda',
    'Votes en cours': 'Ongoing votes', 'Publier un PV': 'Publish minutes',
    'Nouvelle publication': 'New post', 'Publier': 'Publish', 'Confirmer': 'Confirm', 'Inscrit': 'Registered',
    // Configuration
    'Enregistrer': 'Save', 'Gestion des cycles': 'Cycle Management', 'Règles de pénalité': 'Penalty Rules',
    'Montant de la cotisation': 'Contribution Amount', 'Fréquence du cycle': 'Cycle Frequency',
    'Hebdomadaire': 'Weekly', 'Bimensuelle': 'Bi-Weekly', 'Mensuelle': 'Monthly',
    'Logique de rotation des versements': 'Payout Rotation Logic', 'Tirage aléatoire': 'Randomized Draw',
    'Par ancienneté': 'Seniority Based', "Besoins prioritaires d'urgence": 'Emergency Priority Needs',
    'Séquentiel fixe': 'Fixed Sequential', 'Journal des sanctions actives': 'Active Penalty Log',
    'Cotisation en retard': 'Late Contribution', 'Absence aux réunions': 'Meeting Absence',
    'Retrait anticipé': 'Early Withdrawal', 'Infraction': 'Violation', 'Montant': 'Amount',
    'Lever': 'Waive', 'Levée': 'Waived', 'Configuration & Sanctions': 'Settings & Penalties',
    // Profil
    'Score de fiabilité': 'Reliability Score', 'Épargne totale': 'Total Savings',
    "Score d'impact": 'Impact Score', 'Modifier le profil': 'Edit Profile',
    'Partager le profil': 'Share Profile', 'Mes cycles actifs': 'My Active Cycles', 'Tout voir': 'View all',
    'Très fiable': 'Highly reliable', 'Fiable': 'Reliable', 'Correct': 'Fair', 'Fragile': 'Fragile',
    // Boutons / divers
    'Annuler': 'Cancel', 'Créer': 'Create', 'Télécharger': 'Download',
    'Fonctionnalité bientôt disponible.': 'Feature coming soon.',
    // Cartes rendues dynamiquement en JS (libellés fixes)
    'Cotisation reçue': 'Contribution received', 'Versement effectué': 'Payout made',
    'Décaissement de prêt': 'Loan disbursement', 'Remboursement reçu': 'Repayment received',
    'Apport à la caisse': 'Fund contribution', 'Aide de solidarité': 'Solidarity aid',
    "Paiement d'enchère": 'Auction payment', 'Cotisation réglée': 'Contribution paid',
    'EN COURS': 'ACTIVE', 'À JOUR': 'UP TO DATE', 'Éligible': 'Eligible',
    'Déjà servi': 'Already served', 'Enchérisseur': 'Bidder', 'Payé (retard)': 'Paid (late)',
    'Cagnotte': 'Pool', 'Progression de la cagnotte': 'Pool progress',
    'À venir': 'Upcoming', 'Planifié': 'Scheduled',
    'Taux communautaire': 'Community rate', "taux d'intérêt annuel": 'annual interest rate',
    'Distributions récentes': 'Recent distributions', 'Statut des Membres ce Mois': 'Member status this month',
    'Bâtissons un avenir collectif': 'Building a collective future', 'Ajuster les règles': 'Adjust the rules',
    "Tableau d'Amortissement Complet": 'Full Amortization Table', 'Badges financiers': 'Financial badges',
    'Historique récent': 'Recent history', 'Payeur ponctuel': 'On-time payer',
    'Sans pénalité': 'No penalty', 'Membre fidèle': 'Loyal member', 'Premier pas': 'First step',
    // Flux tontine (validation trésorier + versement du pot)
    'Déclarer le paiement': 'Declare payment', 'Déclarer': 'Declare', 'Valider': 'Validate', 'Rejeter': 'Reject',
    'En validation': 'Pending validation', 'En attente de validation': 'Awaiting validation',
    'Verser le pot': 'Pay out the pot', 'Activer le cycle': 'Activate cycle', 'Vous': 'You',
    'Brouillon': 'Draft', 'Terminé': 'Completed', 'Annulé': 'Cancelled', 'ACTUEL': 'CURRENT',
    // Assemblées & votes
    'Prochaines Assemblées': 'Upcoming Meetings', '+ Nouvelle assemblée': '+ New meeting',
    'Nouvelle assemblée': 'New meeting', 'Présent': 'Attending', 'Vote en cours': 'Open vote',
    'Vote clôturé': 'Closed vote', '+ Lancer un vote': '+ Start a vote', 'Lancer un vote': 'Start a vote',
    'Rejoindre le cycle': 'Join the cycle', 'Assemblées': 'Meetings', 'Votes lancés': 'Votes started',
    'Votes exprimés': 'Votes cast', 'Comptes rendus': 'Minutes', 'Votes en cours': 'Ongoing votes',
  };

  const PH = {
    'Rechercher comptes, cycles…': 'Search accounts, cycles…',
    'Rechercher membres ou cycles…': 'Search members or cycles…',
    'Rechercher membres ou journaux…': 'Search members or logs…',
    'Rechercher membres ou transactions…': 'Search members or transactions…',
    'Rechercher membres, cycles ou transactions…': 'Search members, cycles or transactions…',
    'Rechercher des transactions…': 'Search transactions…',
    'Rechercher un prêt ou une transaction…': 'Search a loan or transaction…',
    'Rechercher un membre ou un cycle…': 'Search a member or cycle…',
    'Rechercher un PV, une décision…': 'Search minutes, a decision…',
  };

  let lang = localStorage.getItem(KEY) === 'en' ? 'en' : 'fr';

  function shouldSkip(node) {
    const p = node.parentNode;
    if (!p || p.nodeType !== 1) return true;
    const tag = p.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT') return true;
    if (p.closest('[translate="no"], .material-symbols-outlined')) return true;
    return false;
  }

  function translateTextNode(node) {
    if (shouldSkip(node)) return;
    const raw = node.nodeValue;
    const key = raw.trim();
    if (!key) return;
    if (lang === 'en') {
      if (node.__fr === undefined && DICT[key] !== undefined) {
        node.__fr = raw;
        node.nodeValue = raw.replace(key, DICT[key]);
      }
    } else if (node.__fr !== undefined) {
      node.nodeValue = node.__fr;
      node.__fr = undefined;
    }
  }

  function translatePlaceholder(el) {
    const ph = el.getAttribute('placeholder');
    if (!ph) return;
    const key = ph.trim();
    if (lang === 'en') {
      if (el.__phfr === undefined && PH[key] !== undefined) { el.__phfr = ph; el.setAttribute('placeholder', PH[key]); }
    } else if (el.__phfr !== undefined) { el.setAttribute('placeholder', el.__phfr); el.__phfr = undefined; }
  }

  function walk(root) {
    if (root.nodeType === 3) { translateTextNode(root); return; }
    if (root.nodeType !== 1) return;
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let n;
    while ((n = tw.nextNode())) nodes.push(n);
    nodes.forEach(translateTextNode);
    root.querySelectorAll?.('[placeholder]').forEach(translatePlaceholder);
    if (root.hasAttribute?.('placeholder')) translatePlaceholder(root);
  }

  function applyAll() {
    walk(document.body);
    document.documentElement.setAttribute('lang', lang);
  }

  function setLang(next) {
    lang = next === 'en' ? 'en' : 'fr';
    localStorage.setItem(KEY, lang);
    applyAll();
    updateToggle();
  }

  function updateToggle() {
    document.querySelectorAll('[data-lang-toggle] [data-lang]').forEach((b) => {
      const on = b.getAttribute('data-lang') === lang;
      b.className =
        'px-2 py-0.5 rounded-md text-xs font-bold transition-colors ' +
        (on ? 'bg-primary text-on-primary' : 'text-on-surface-variant');
    });
  }

  function buildToggle() {
    const wrap = document.createElement('div');
    wrap.className = 'flex items-center justify-between px-4 py-2 text-sm text-on-surface-variant';
    wrap.innerHTML =
      '<span class="flex items-center gap-3"><span translate="no" class="material-symbols-outlined">translate</span>Langue</span>' +
      '<span data-lang-toggle class="flex items-center gap-1 bg-surface-container-highest rounded-lg p-0.5">' +
      '<button data-lang="fr">FR</button><button data-lang="en">EN</button></span>';
    wrap.querySelectorAll('[data-lang]').forEach((b) =>
      b.addEventListener('click', () => setLang(b.getAttribute('data-lang'))),
    );
    return wrap;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const host = document.querySelector('[data-i18n-host]');
    if (host) host.appendChild(buildToggle());
    if (lang === 'en') applyAll();
    updateToggle();

    // Contenu injecté dynamiquement (tableaux, modales…)
    const obs = new MutationObserver((mutations) => {
      if (lang !== 'en') return;
      for (const m of mutations) m.addedNodes.forEach((node) => walk(node));
    });
    obs.observe(document.body, { childList: true, subtree: true });
  });

  window.TerraI18n = { setLang, t: (frText) => (lang === 'en' ? DICT[frText] || frText : frText) };
})();
