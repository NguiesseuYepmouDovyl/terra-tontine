import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ContributionStatus,
  CycleFrequency,
  CycleStatus,
  TransactionType,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ReliabilityService } from '../reliability/reliability.service';
import { CreateCycleDto } from './dto/create-cycle.dto';

function addPeriods(from: Date, frequency: CycleFrequency, periods: number): Date {
  const d = new Date(from);
  if (frequency === CycleFrequency.WEEKLY) d.setDate(d.getDate() + 7 * periods);
  else if (frequency === CycleFrequency.BIWEEKLY) d.setDate(d.getDate() + 14 * periods);
  else d.setMonth(d.getMonth() + periods);
  return d;
}

@Injectable()
export class CyclesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reliability: ReliabilityService,
  ) {}

  create(createdById: string, dto: CreateCycleDto) {
    return this.prisma.cycle.create({
      data: {
        name: dto.name,
        description: dto.description,
        frequency: dto.frequency,
        contributionAmount: dto.contributionAmount,
        currency: dto.currency ?? 'XAF',
        startDate: new Date(dto.startDate),
        maxMembers: dto.maxMembers,
        createdById,
      },
    });
  }

  findAll() {
    return this.prisma.cycle.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { memberships: true } } },
    });
  }

  async findOne(id: string) {
    const cycle = await this.prisma.cycle.findUnique({
      where: { id },
      include: {
        memberships: {
          include: { user: { select: { id: true, firstName: true, lastName: true, reliabilityScore: true } } },
          orderBy: { payoutOrder: 'asc' },
        },
        contributions: { orderBy: { dueDate: 'asc' } },
      },
    });
    if (!cycle) throw new NotFoundException('Cycle introuvable.');
    return cycle;
  }

  async join(cycleId: string, userId: string) {
    const cycle = await this.prisma.cycle.findUnique({
      where: { id: cycleId },
      include: { _count: { select: { memberships: true } } },
    });
    if (!cycle) throw new NotFoundException('Cycle introuvable.');
    if (cycle.status !== CycleStatus.DRAFT) {
      throw new BadRequestException('Ce cycle n\'accepte plus de nouveaux membres.');
    }
    if (cycle._count.memberships >= cycle.maxMembers) {
      throw new BadRequestException('Cycle complet.');
    }
    return this.prisma.cycleMembership.create({
      data: { cycleId, userId, payoutOrder: cycle._count.memberships + 1 },
    });
  }

  /** Active le cycle et ouvre la première échéance de contribution pour chaque membre. */
  async activate(cycleId: string) {
    const cycle = await this.prisma.cycle.findUnique({
      where: { id: cycleId },
      include: { memberships: true },
    });
    if (!cycle) throw new NotFoundException('Cycle introuvable.');
    if (cycle.status !== CycleStatus.DRAFT) {
      throw new BadRequestException('Le cycle est déjà actif ou clôturé.');
    }
    if (cycle.memberships.length < 2) {
      throw new BadRequestException('Au moins deux membres sont requis.');
    }

    // Échéancier complet : autant de tours que de membres (chacun reçoit le pot une fois).
    const rounds = cycle.memberships.length;
    const schedule: {
      cycleId: string;
      userId: string;
      amount: typeof cycle.contributionAmount;
      dueDate: Date;
    }[] = [];
    for (let period = 1; period <= rounds; period++) {
      const dueDate = addPeriods(cycle.startDate, cycle.frequency, period);
      for (const m of cycle.memberships) {
        schedule.push({ cycleId, userId: m.userId, amount: cycle.contributionAmount, dueDate });
      }
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.contribution.createMany({ data: schedule });
      return tx.cycle.update({
        where: { id: cycleId },
        data: { status: CycleStatus.ACTIVE, endDate: addPeriods(cycle.startDate, cycle.frequency, rounds) },
      });
    });
  }

  /** Échéancier personnel : toutes les cotisations de l'utilisateur, par date. */
  findMyContributions(userId: string) {
    return this.prisma.contribution.findMany({
      where: { userId },
      orderBy: { dueDate: 'asc' },
      include: { cycle: { select: { name: true, currency: true } } },
    });
  }

  /** Enregistre le paiement d'une contribution + transaction, puis recalcule le score. */
  async payContribution(contributionId: string, requester: { id: string; role: string }) {
    const contribution = await this.prisma.contribution.findUnique({
      where: { id: contributionId },
    });
    if (!contribution) throw new NotFoundException('Contribution introuvable.');
    if (contribution.status === ContributionStatus.PAID) {
      throw new BadRequestException('Contribution déjà réglée.');
    }

    const now = new Date();
    const status = now > contribution.dueDate ? ContributionStatus.LATE : ContributionStatus.PAID;

    await this.prisma.$transaction(async (tx) => {
      await tx.contribution.update({
        where: { id: contributionId },
        data: { status, paidDate: now },
      });
      await tx.transaction.create({
        data: {
          type: TransactionType.CONTRIBUTION,
          amount: contribution.amount,
          userId: contribution.userId,
          reference: contribution.cycleId,
          note: 'Cotisation de cycle',
        },
      });
    });

    await this.reliability.recalculate(contribution.userId);
    return this.prisma.contribution.findUnique({ where: { id: contributionId } });
  }

  /** Le membre déclare avoir payé sa cotisation → en attente de validation du trésorier. */
  async declareContribution(contributionId: string, requester: { id: string; role: string }) {
    const c = await this.prisma.contribution.findUnique({ where: { id: contributionId } });
    if (!c) throw new NotFoundException('Contribution introuvable.');
    if (requester.role === 'MEMBRE' && c.userId !== requester.id) {
      throw new BadRequestException('Vous ne pouvez déclarer que vos propres cotisations.');
    }
    if (c.status === ContributionStatus.PAID || c.status === ContributionStatus.LATE) {
      throw new BadRequestException('Cotisation déjà réglée.');
    }
    if (c.status === ContributionStatus.DECLARED) {
      throw new BadRequestException('Paiement déjà déclaré, en attente de validation.');
    }
    return this.prisma.contribution.update({
      where: { id: contributionId },
      data: { status: ContributionStatus.DECLARED },
    });
  }

  /** Le trésorier valide la déclaration → enregistre le paiement + transaction + recalcul du score. */
  async validateContribution(contributionId: string, _validator: { id: string; role: string }) {
    const c = await this.prisma.contribution.findUnique({ where: { id: contributionId } });
    if (!c) throw new NotFoundException('Contribution introuvable.');
    if (c.status === ContributionStatus.PAID || c.status === ContributionStatus.LATE) {
      throw new BadRequestException('Cotisation déjà réglée.');
    }

    const now = new Date();
    const status = now > c.dueDate ? ContributionStatus.LATE : ContributionStatus.PAID;
    await this.prisma.$transaction(async (tx) => {
      await tx.contribution.update({ where: { id: contributionId }, data: { status, paidDate: now } });
      await tx.transaction.create({
        data: {
          type: TransactionType.CONTRIBUTION,
          amount: c.amount,
          userId: c.userId,
          reference: c.cycleId,
          note: 'Cotisation de cycle (validée)',
        },
      });
    });
    await this.reliability.recalculate(c.userId);
    return this.prisma.contribution.findUnique({ where: { id: contributionId } });
  }

  /** Le trésorier rejette une déclaration → la cotisation repasse en attente. */
  async rejectContribution(contributionId: string) {
    const c = await this.prisma.contribution.findUnique({ where: { id: contributionId } });
    if (!c) throw new NotFoundException('Contribution introuvable.');
    if (c.status !== ContributionStatus.DECLARED) {
      throw new BadRequestException('Seule une déclaration en attente peut être rejetée.');
    }
    return this.prisma.contribution.update({
      where: { id: contributionId },
      data: { status: ContributionStatus.PENDING },
    });
  }

  /** Versement du pot au bénéficiaire du tour courant (Trésorier/Admin). Fait avancer la rotation. */
  async payout(cycleId: string) {
    const cycle = await this.prisma.cycle.findUnique({
      where: { id: cycleId },
      include: {
        memberships: {
          include: { user: { select: { id: true, firstName: true, lastName: true } } },
          orderBy: { payoutOrder: 'asc' },
        },
        contributions: { orderBy: { dueDate: 'asc' } },
      },
    });
    if (!cycle) throw new NotFoundException('Cycle introuvable.');
    if (cycle.status !== CycleStatus.ACTIVE) {
      throw new BadRequestException("Le cycle n'est pas actif.");
    }

    const members = cycle.memberships;
    const beneficiary = members.find((m) => !m.hasReceivedPayout);
    if (!beneficiary) throw new BadRequestException('Tous les membres ont déjà reçu le pot.');

    // Tour courant = nombre de versements déjà effectués.
    const roundIndex = members.filter((m) => m.hasReceivedPayout).length;
    const dueDates = [...new Set(cycle.contributions.map((c) => c.dueDate.toISOString()))].sort();
    const roundDue = dueDates[roundIndex];
    if (!roundDue) throw new BadRequestException('Aucune échéance pour ce tour.');

    const roundContribs = cycle.contributions.filter((c) => c.dueDate.toISOString() === roundDue);
    const allPaid = roundContribs.every(
      (c) => c.status === ContributionStatus.PAID || c.status === ContributionStatus.LATE,
    );
    if (!allPaid) {
      throw new BadRequestException('Toutes les cotisations du tour ne sont pas encore validées.');
    }

    const pot = cycle.contributionAmount.mul(members.length);
    const lastBeneficiary = members.filter((m) => !m.hasReceivedPayout).length === 1;

    await this.prisma.$transaction(async (tx) => {
      await tx.cycleMembership.update({
        where: { id: beneficiary.id },
        data: { hasReceivedPayout: true },
      });
      await tx.transaction.create({
        data: {
          type: TransactionType.PAYOUT,
          amount: pot,
          userId: beneficiary.userId,
          reference: cycleId,
          note: `Versement du pot — tour ${roundIndex + 1}`,
        },
      });
      if (lastBeneficiary) {
        await tx.cycle.update({ where: { id: cycleId }, data: { status: CycleStatus.COMPLETED } });
      }
    });

    return {
      beneficiary: beneficiary.user,
      amount: pot,
      round: roundIndex + 1,
      completed: lastBeneficiary,
    };
  }
}
