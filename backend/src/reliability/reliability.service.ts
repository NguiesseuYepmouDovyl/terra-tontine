import { Injectable } from '@nestjs/common';
import { ContributionStatus, InstallmentStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface ReliabilityBreakdown {
  score: number;
  totalDue: number;
  onTime: number;
  late: number;
  missed: number;
  onTimeRatio: number;
  unpaidPenalties: number;
  seniorityMonths: number;
}

/**
 * Score de Fiabilité (0–100) — basé sur la ponctualité des paiements.
 *
 * Formule :
 *   score = 100 − (tauxRetard × 30) − (tauxManqué × 60) − impactPénalités + bonusAncienneté
 *   borné à [0, 100].
 *
 * Sources de ponctualité :
 *   - Contributions de cycles (statut PAID/LATE/MISSED, paiement avant échéance)
 *   - Échéances de prêts (LoanInstallment)
 */
@Injectable()
export class ReliabilityService {
  private static readonly BASE = 100;
  private static readonly LATE_WEIGHT = 30;
  private static readonly MISSED_WEIGHT = 60;
  private static readonly PENALTY_UNIT = 2;
  private static readonly PENALTY_CAP = 20;
  private static readonly SENIORITY_CAP = 6; // +6 max

  constructor(private readonly prisma: PrismaService) {}

  async getBreakdown(userId: string): Promise<ReliabilityBreakdown> {
    const [contributions, installments, unpaidPenalties, user] = await Promise.all([
      this.prisma.contribution.findMany({
        where: { userId, status: { not: ContributionStatus.PENDING } },
        select: { status: true, dueDate: true, paidDate: true },
      }),
      this.prisma.loanInstallment.findMany({
        where: { loan: { userId }, status: { not: InstallmentStatus.PENDING } },
        select: { status: true, dueDate: true, paidDate: true },
      }),
      this.prisma.penalty.count({ where: { userId, status: 'PENDING' } }),
      this.prisma.user.findUnique({ where: { id: userId }, select: { createdAt: true } }),
    ]);

    let onTime = 0;
    let late = 0;
    let missed = 0;

    const classify = (status: string, dueDate: Date, paidDate: Date | null) => {
      if (status === 'MISSED') {
        missed++;
      } else if (status === 'LATE' || (paidDate && paidDate > dueDate)) {
        late++;
      } else if (paidDate) {
        onTime++;
      }
    };

    for (const c of contributions) classify(c.status, c.dueDate, c.paidDate);
    for (const i of installments) classify(i.status, i.dueDate, i.paidDate);

    const totalDue = onTime + late + missed;
    const lateRatio = totalDue ? late / totalDue : 0;
    const missedRatio = totalDue ? missed / totalDue : 0;
    const onTimeRatio = totalDue ? onTime / totalDue : 1;

    const penaltyImpact = Math.min(
      unpaidPenalties * ReliabilityService.PENALTY_UNIT,
      ReliabilityService.PENALTY_CAP,
    );

    const seniorityMonths = user
      ? Math.floor((Date.now() - user.createdAt.getTime()) / (30 * 24 * 3600 * 1000))
      : 0;
    // Bonus d'ancienneté accordé seulement si l'historique est globalement sain.
    const seniorityBonus =
      onTimeRatio >= 0.8
        ? Math.min(seniorityMonths * 0.5, ReliabilityService.SENIORITY_CAP)
        : 0;

    const raw =
      ReliabilityService.BASE -
      lateRatio * ReliabilityService.LATE_WEIGHT -
      missedRatio * ReliabilityService.MISSED_WEIGHT -
      penaltyImpact +
      seniorityBonus;

    const score = Math.max(0, Math.min(100, Math.round(raw)));

    return {
      score,
      totalDue,
      onTime,
      late,
      missed,
      onTimeRatio: Number(onTimeRatio.toFixed(2)),
      unpaidPenalties,
      seniorityMonths,
    };
  }

  /** Recalcule et persiste le score d'un utilisateur. */
  async recalculate(userId: string): Promise<number> {
    const { score } = await this.getBreakdown(userId);
    await this.prisma.user.update({ where: { id: userId }, data: { reliabilityScore: score } });
    return score;
  }

  /** Recalcule le score de tous les utilisateurs (tâche batch). */
  async recalculateAll(): Promise<number> {
    const users = await this.prisma.user.findMany({ select: { id: true } });
    for (const u of users) await this.recalculate(u.id);
    return users.length;
  }
}
