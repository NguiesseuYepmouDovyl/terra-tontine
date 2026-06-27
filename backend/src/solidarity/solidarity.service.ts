import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AidStatus, TransactionType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SolidarityService {
  constructor(private readonly prisma: PrismaService) {}

  /** Caisse singleton (créée à la volée si absente). */
  async getFund() {
    const existing = await this.prisma.solidarityFund.findFirst({ include: { claims: false } });
    return existing ?? this.prisma.solidarityFund.create({ data: {} });
  }

  async contribute(amount: number, userId: string) {
    const fund = await this.getFund();
    return this.prisma.$transaction(async (tx) => {
      await tx.transaction.create({
        data: {
          type: TransactionType.SOLIDARITY_IN,
          amount,
          userId,
          reference: fund.id,
          note: 'Abondement caisse de solidarité',
        },
      });
      return tx.solidarityFund.update({
        where: { id: fund.id },
        data: { balance: { increment: amount } },
      });
    });
  }

  async requestAid(userId: string, amount: number, reason: string) {
    const fund = await this.getFund();
    return this.prisma.aidClaim.create({
      data: { fundId: fund.id, userId, amount, reason, status: AidStatus.REQUESTED },
    });
  }

  listClaims() {
    return this.prisma.aidClaim.findMany({
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { firstName: true, lastName: true } } },
    });
  }

  /** Décision sur une demande d'aide. L'approbation décaisse depuis la caisse. */
  async decide(claimId: string, deciderId: string, approve: boolean) {
    const claim = await this.prisma.aidClaim.findUnique({
      where: { id: claimId },
      include: { fund: true },
    });
    if (!claim) throw new NotFoundException('Demande introuvable.');
    if (claim.status !== AidStatus.REQUESTED) {
      throw new BadRequestException('Demande déjà traitée.');
    }

    if (!approve) {
      return this.prisma.aidClaim.update({
        where: { id: claimId },
        data: { status: AidStatus.REJECTED, decidedById: deciderId },
      });
    }

    if (Number(claim.fund.balance) < Number(claim.amount)) {
      throw new BadRequestException('Solde de la caisse insuffisant.');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.solidarityFund.update({
        where: { id: claim.fundId },
        data: { balance: { decrement: claim.amount } },
      });
      await tx.transaction.create({
        data: {
          type: TransactionType.SOLIDARITY_OUT,
          amount: claim.amount,
          userId: claim.userId,
          reference: claim.fundId,
          note: 'Aide solidarité versée',
        },
      });
      return tx.aidClaim.update({
        where: { id: claimId },
        data: { status: AidStatus.PAID, decidedById: deciderId },
      });
    });
  }
}
