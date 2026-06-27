import {
  PrismaClient,
  Role,
  CycleFrequency,
  CycleStatus,
  ContributionStatus,
  TransactionType,
  LoanStatus,
  InstallmentStatus,
  AuctionStatus,
  AidStatus,
  PenaltyStatus,
  Prisma,
} from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

const addMonths = (date: Date, n: number) => {
  const d = new Date(date);
  d.setMonth(d.getMonth() + n);
  return d;
};
const addDays = (date: Date, n: number) => new Date(date.getTime() + n * 86400000);
const round2 = (x: number) => Math.round(x * 100) / 100;
const rint = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
const sample = <T>(arr: T[]): T => arr[rint(0, arr.length - 1)];
const pick = <T>(arr: T[], n: number): T[] => {
  const c = [...arr];
  const r: T[] = [];
  while (r.length < n && c.length) r.push(c.splice(rint(0, c.length - 1), 1)[0]);
  return r;
};

// Transactions accumulées puis insérées en masse.
const txAll: Prisma.TransactionCreateManyInput[] = [];
const tx = (t: Prisma.TransactionCreateManyInput) => txAll.push(t);

async function main() {
  console.log('🌱 Seed Terra Tontine (jeu de données complet)…');
  const password = await argon2.hash('Password123', { type: argon2.argon2id });

  // ─────────────── Utilisateurs (18) ───────────────
  const memberNames = [
    'Fatou Bello', 'Paul Eyenga', 'Amina Diallo', 'Samuel Kouassi', 'Linda Atangana',
    'Marie Nguema', 'David Onana', 'Sophie Fotso', 'Ibrahim Sow', 'Grace Ekwe',
    'Joseph Biya', 'Clarisse Manga', 'Eric Tchoua', 'Nadia Bemba', 'Olivier Kamga', 'Rose Ndong',
  ];
  const usersData = [
    { email: 'admin@terratontine.cm', first: 'Awa', last: 'Ndongo', role: Role.ADMIN },
    { email: 'tresorier@terratontine.cm', first: 'Jean', last: 'Mballa', role: Role.TRESORIER },
    ...memberNames.map((n, i) => ({
      email: `membre${i + 1}@terratontine.cm`,
      first: n.split(' ')[0],
      last: n.split(' ')[1],
      role: Role.MEMBRE,
    })),
  ];
  const users: { id: string; email: string; first: string }[] = [];
  for (const u of usersData) {
    const created = await prisma.user.create({
      data: {
        email: u.email,
        passwordHash: password,
        firstName: u.first,
        lastName: u.last,
        role: u.role,
        reliabilityScore: u.role === Role.MEMBRE ? rint(78, 100) : 100,
      },
    });
    users.push({ id: created.id, email: u.email, first: u.first });
  }
  const adminId = users[0].id;
  const tresId = users[1].id;
  const members = users.slice(2); // 16 membres
  const allIds = users.map((u) => u.id);
  const memberIds = members.map((m) => m.id);

  // ─────────────── Configuration & caisse ───────────────
  await prisma.associationConfig.create({
    data: { defaultInterestRate: 5, latePenaltyAmount: 2000, gracePeriodDays: 3, defaultCurrency: 'XAF' },
  });
  let fundBalance = 150000;
  const fund = await prisma.solidarityFund.create({
    data: { name: 'Caisse de Secours', balance: fundBalance, currency: 'XAF' },
  });

  // ─────────────── Cycles (16) + cotisations + versements ───────────────
  const themes = [
    'Récolte', 'Cagnotte Travaux', 'Solidarité Femmes', 'Épargne Jeunes', 'Fonds Scolaire',
    'Tontine Marché', 'Cercle Épargne', 'Avenir Commun', 'Projet Maison', 'Fonds Santé',
    'Cagnotte Fêtes', 'Groupe Agricole', 'Réseau Solidaire', 'Bourse Études', 'Caisse Verte', 'Cercle Aîné',
  ];
  const contribAll: Prisma.ContributionCreateManyInput[] = [];
  const activeCycleIds: string[] = [];

  for (let i = 0; i < 16; i++) {
    const amount = [25000, 50000, 75000, 100000][i % 4];
    const cyMembers = pick(memberIds, 5);
    const isActive = i < 10; // 10 actifs (avec échéancier), 6 brouillons
    const startMonthsAgo = rint(3, 8);
    const start = addMonths(new Date(), -startMonthsAgo);
    const rounds = cyMembers.length;
    const paidRounds = isActive ? rint(1, 4) : 0;

    const cycle = await prisma.cycle.create({
      data: {
        name: `${themes[i]} 2026`,
        description: `${themes[i]} — tontine mensuelle de la communauté`,
        frequency: CycleFrequency.MONTHLY,
        contributionAmount: amount,
        currency: 'XAF',
        startDate: start,
        endDate: addMonths(start, rounds),
        maxMembers: 12,
        status: isActive ? CycleStatus.ACTIVE : CycleStatus.DRAFT,
        createdById: adminId,
        memberships: {
          create: cyMembers.map((uid, idx) => ({
            userId: uid,
            payoutOrder: idx + 1,
            hasReceivedPayout: idx < paidRounds,
          })),
        },
      },
    });
    if (isActive) activeCycleIds.push(cycle.id);

    if (isActive) {
      for (let period = 1; period <= rounds; period++) {
        const dueDate = addMonths(start, period);
        const isPaid = period <= paidRounds;
        for (let mi = 0; mi < cyMembers.length; mi++) {
          const uid = cyMembers[mi];
          let status: ContributionStatus = ContributionStatus.PENDING;
          let paidDate: Date | null = null;
          if (isPaid) {
            const late = period === paidRounds && mi === rounds - 1; // un retard occasionnel
            status = late ? ContributionStatus.LATE : ContributionStatus.PAID;
            paidDate = late ? addDays(dueDate, 4) : addDays(dueDate, -2);
            tx({ type: TransactionType.CONTRIBUTION, amount, userId: uid, reference: cycle.id, note: `Cotisation ${themes[i]}`, createdAt: paidDate });
          }
          contribAll.push({ cycleId: cycle.id, userId: uid, amount, dueDate, status, paidDate });
        }
        if (isPaid) {
          tx({ type: TransactionType.PAYOUT, amount: amount * rounds, userId: cyMembers[period - 1], reference: cycle.id, note: `Versement du pot — tour ${period}`, createdAt: dueDate });
        }
      }
    }
  }
  await prisma.contribution.createMany({ data: contribAll });

  // ─────────────── Prêts (16) + échéances ───────────────
  const buildSchedule = (principal: number, annualRate: number, n: number) => {
    const r = annualRate / 100 / 12;
    const M = r === 0 ? principal / n : (principal * r) / (1 - Math.pow(1 + r, -n));
    let balance = principal;
    const rows: { sequence: number; principalDue: number; interestDue: number; totalDue: number; balanceAfter: number }[] = [];
    for (let s = 1; s <= n; s++) {
      const interest = balance * r;
      const principalDue = M - interest;
      balance -= principalDue;
      rows.push({ sequence: s, principalDue: round2(principalDue), interestDue: round2(interest), totalDue: round2(M), balanceAfter: round2(Math.max(0, balance)) });
    }
    return rows;
  };
  const purposes = ['Achat de semences', 'Frais de scolarité', 'Fonds de commerce', 'Travaux maison', 'Matériel agricole', 'Soins de santé'];
  const installmentAll: Prisma.LoanInstallmentCreateManyInput[] = [];
  for (let i = 0; i < 16; i++) {
    const uid = sample(memberIds);
    const principal = rint(5, 50) * 10000;
    const term = sample([6, 12, 24]);
    const status = [LoanStatus.ACTIVE, LoanStatus.ACTIVE, LoanStatus.ACTIVE, LoanStatus.REPAID, LoanStatus.PENDING, LoanStatus.PENDING, LoanStatus.APPROVED, LoanStatus.REJECTED][i % 8];
    const disbursedAt = addMonths(new Date(), -rint(1, 6));
    const loan = await prisma.loan.create({
      data: {
        userId: uid,
        principal,
        interestRate: 4.5,
        termMonths: term,
        purpose: sample(purposes),
        status,
        approvedById: status === LoanStatus.PENDING || status === LoanStatus.REJECTED ? null : tresId,
        disbursedAt: status === LoanStatus.ACTIVE || status === LoanStatus.REPAID ? disbursedAt : null,
      },
    });
    if (status === LoanStatus.ACTIVE || status === LoanStatus.REPAID) {
      const sched = buildSchedule(principal, 4.5, term);
      const paidCount = status === LoanStatus.REPAID ? term : rint(1, Math.min(3, term));
      for (const s of sched) {
        const paid = s.sequence <= paidCount;
        installmentAll.push({
          loanId: loan.id,
          sequence: s.sequence,
          dueDate: addMonths(disbursedAt, s.sequence),
          principalDue: s.principalDue,
          interestDue: s.interestDue,
          totalDue: s.totalDue,
          balanceAfter: s.balanceAfter,
          status: paid ? InstallmentStatus.PAID : InstallmentStatus.PENDING,
          paidDate: paid ? addMonths(disbursedAt, s.sequence) : null,
        });
        if (paid) tx({ type: TransactionType.LOAN_REPAYMENT, amount: s.totalDue, userId: uid, reference: loan.id, note: `Remboursement #${s.sequence}`, createdAt: addMonths(disbursedAt, s.sequence) });
      }
      tx({ type: TransactionType.LOAN_DISBURSEMENT, amount: principal, userId: uid, reference: loan.id, note: 'Décaissement de prêt', createdAt: disbursedAt });
    }
  }
  await prisma.loanInstallment.createMany({ data: installmentAll });

  // ─────────────── Enchères (16) + offres ───────────────
  for (let i = 0; i < 16; i++) {
    const cid = sample(activeCycleIds);
    const minBid = rint(2, 10) * 1000;
    const status = [AuctionStatus.OPEN, AuctionStatus.OPEN, AuctionStatus.CLOSED, AuctionStatus.AWARDED][i % 4];
    const bidders = pick(memberIds, rint(2, 4));
    let cur = minBid;
    const bidsData = bidders.map((uid) => {
      cur += rint(1, 5) * 1000;
      return { userId: uid, amount: cur, createdAt: addDays(new Date(), -rint(0, 5)) };
    });
    await prisma.auction.create({
      data: {
        cycleId: cid,
        title: `Enchère tour anticipé #${i + 1}`,
        status,
        minBid,
        startsAt: addDays(new Date(), -rint(1, 6)),
        endsAt: addDays(new Date(), rint(1, 7)),
        bids: { create: bidsData },
      },
    });
  }

  // ─────────────── Caisse de solidarité : aides (16) ───────────────
  const reasons = ['Frais médicaux', 'Soutien deuil', 'Naissance', 'Sinistre habitation', 'Frais de scolarité', 'Urgence familiale'];
  const claimRows: Prisma.AidClaimCreateManyInput[] = [];
  fundBalance += 50000;
  tx({ type: TransactionType.SOLIDARITY_IN, amount: 50000, userId: adminId, reference: fund.id, note: 'Apport à la caisse', createdAt: addDays(new Date(), -25) });
  for (let i = 0; i < 16; i++) {
    const uid = sample(memberIds);
    const amount = rint(2, 10) * 10000;
    const status = [AidStatus.REQUESTED, AidStatus.REQUESTED, AidStatus.APPROVED, AidStatus.PAID, AidStatus.PAID, AidStatus.REJECTED][i % 6];
    claimRows.push({ fundId: fund.id, userId: uid, amount, reason: sample(reasons), status, decidedById: status === AidStatus.REQUESTED ? null : adminId });
    if (status === AidStatus.PAID) {
      fundBalance -= amount;
      tx({ type: TransactionType.SOLIDARITY_OUT, amount, userId: uid, reference: fund.id, note: 'Aide de solidarité versée', createdAt: addDays(new Date(), -rint(1, 20)) });
    }
  }
  await prisma.aidClaim.createMany({ data: claimRows });
  await prisma.solidarityFund.update({ where: { id: fund.id }, data: { balance: fundBalance } });

  // ─────────────── Sanctions (16) ───────────────
  const penReasons = ['Cotisation en retard', 'Absence à l’assemblée', 'Retrait anticipé', 'Non-respect du règlement'];
  const penRows: Prisma.PenaltyCreateManyInput[] = [];
  for (let i = 0; i < 16; i++) {
    const uid = sample(memberIds);
    const status = [PenaltyStatus.PENDING, PenaltyStatus.PENDING, PenaltyStatus.PAID, PenaltyStatus.WAIVED][i % 4];
    const amount = sample([2000, 2500, 5000]);
    penRows.push({ userId: uid, cycleId: sample(activeCycleIds), amount, reason: sample(penReasons), status });
    if (status === PenaltyStatus.PAID) tx({ type: TransactionType.PENALTY, amount, userId: uid, note: 'Pénalité réglée', createdAt: addDays(new Date(), -rint(1, 20)) });
  }
  await prisma.penalty.createMany({ data: penRows });

  // ─────────────── Vie communautaire : PV (16) ───────────────
  const postTitles = [
    'PV — Assemblée Générale de lancement', 'Rapport de trésorerie — 1er semestre', 'Compte rendu — réunion du bureau',
    'Bilan du Cycle Récolte', 'Décision — révision du règlement', 'PV — clôture de tour', 'Note sur la caisse de solidarité',
    'Rapport d’activité communautaire', 'Compte rendu — commission prêts', 'PV — vote du budget', 'Bilan des enchères',
    'Plan d’action trimestriel', 'Compte rendu — médiation', 'PV — adhésion de nouveaux membres', 'Rapport de fiabilité', 'Synthèse annuelle',
  ];
  const postRows: Prisma.CommunityPostCreateManyInput[] = postTitles.map((t, i) => ({
    authorId: i % 2 === 0 ? adminId : tresId,
    title: t,
    content: `${t}. Document de référence partagé avec l’ensemble des membres de la communauté.`,
    pinned: i === 0,
    createdAt: addDays(new Date(), -rint(1, 90)),
  }));
  await prisma.communityPost.createMany({ data: postRows });

  // ─────────────── Assemblées (16) + présences ───────────────
  const mtTitles = [
    'AG trimestrielle', 'Réunion du bureau', 'Cercle de réflexion', 'Assemblée extraordinaire', 'Commission prêts',
    'Atelier épargne', 'Médiation communautaire', 'Préparation des fêtes', 'Bilan agricole', 'Comité solidarité',
    'Formation gestion', 'Rencontre des aînés', 'Vote du budget', 'Adhésions nouvelles', 'Clôture de cycle', 'Planification annuelle',
  ];
  const locations = ['Salle Polyvalente', 'Visioconférence', 'Maison communautaire', 'Marché central'];
  for (let i = 0; i < 16; i++) {
    const m = await prisma.meeting.create({
      data: {
        title: mtTitles[i],
        description: `${mtTitles[i]} — ordre du jour communiqué aux membres.`,
        location: sample(locations),
        scheduledAt: addDays(new Date(), rint(2, 60)),
        createdById: i % 2 === 0 ? adminId : tresId,
      },
    });
    const attendees = pick(memberIds, rint(2, 6));
    await prisma.meetingAttendance.createMany({ data: attendees.map((uid) => ({ meetingId: m.id, userId: uid })) });
  }

  // ─────────────── Votes (16) + bulletins ───────────────
  const questions = [
    'Investir dans un système de filtration d’eau ?', 'Augmenter la cotisation mensuelle de 5 % ?',
    'Adopter le nouveau règlement intérieur ?', 'Financer un projet agricole commun ?', 'Organiser une fête de fin d’année ?',
    'Créer un fonds d’urgence dédié ?', 'Modifier l’ordre de versement ?', 'Acheter du matériel partagé ?',
    'Ouvrir l’adhésion à de nouveaux membres ?', 'Soutenir une bourse scolaire ?', 'Réviser le taux des prêts ?',
    'Mettre en place un parrainage ?', 'Planter un verger communautaire ?', 'Numériser les comptes rendus ?',
    'Augmenter la caisse de solidarité ?', 'Adopter une charte écologique ?',
  ];
  for (let i = 0; i < 16; i++) {
    const opts = i % 3 === 0 ? ['Pour', 'Contre', 'Abstention'] : ['Oui, prioritaire', 'À rediscuter'];
    const poll = await prisma.poll.create({
      data: { question: questions[i], createdById: i % 2 === 0 ? adminId : tresId, options: { create: opts.map((label) => ({ label })) } },
      include: { options: true },
    });
    const voters = pick(allIds, rint(4, 12));
    await prisma.ballot.createMany({ data: voters.map((uid) => ({ pollId: poll.id, optionId: sample(poll.options).id, userId: uid })) });
  }

  // ─────────────── Transactions (insertion en masse) ───────────────
  await prisma.transaction.createMany({ data: txAll });

  await summary();
}

async function summary() {
  const [users, cycles, contribs, loans, installments, auctions, bids, claims, penalties, posts, meetings, polls, ballots, txs] = await Promise.all([
    prisma.user.count(), prisma.cycle.count(), prisma.contribution.count(), prisma.loan.count(),
    prisma.loanInstallment.count(), prisma.auction.count(), prisma.bid.count(), prisma.aidClaim.count(),
    prisma.penalty.count(), prisma.communityPost.count(), prisma.meeting.count(), prisma.poll.count(),
    prisma.ballot.count(), prisma.transaction.count(),
  ]);
  console.log('✅ Seed terminé. Mot de passe commun : Password123');
  console.table({
    Membres: users, Cycles: cycles, Cotisations: contribs, Prêts: loans, Échéances: installments,
    Enchères: auctions, Offres: bids, Aides: claims, Sanctions: penalties, PV: posts,
    Assemblées: meetings, Votes: polls, Bulletins: ballots, Transactions: txs,
  });
  console.log('   Comptes : admin@ / tresorier@ / membre1@ … membre16@ terratontine.cm');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
