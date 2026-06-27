import { Injectable } from '@nestjs/common';
import { Prisma, TransactionType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const INFLOWS: TransactionType[] = [
  TransactionType.CONTRIBUTION,
  TransactionType.LOAN_REPAYMENT,
  TransactionType.PENALTY,
  TransactionType.SOLIDARITY_IN,
  TransactionType.AUCTION_PAYMENT,
];

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Totaux par type + entrées/sorties + solde net. */
  async summary() {
    const grouped = await this.prisma.transaction.groupBy({
      by: ['type'],
      _sum: { amount: true },
      _count: true,
    });

    let inflow = new Prisma.Decimal(0);
    let outflow = new Prisma.Decimal(0);
    const byType = grouped.map((g) => {
      const amount = g._sum.amount ?? new Prisma.Decimal(0);
      if (INFLOWS.includes(g.type)) inflow = inflow.add(amount);
      else outflow = outflow.add(amount);
      return { type: g.type, total: amount, count: g._count };
    });

    return {
      inflow,
      outflow,
      balance: inflow.sub(outflow),
      byType,
    };
  }

  /** Grand livre paginé (Rapports & Transactions). */
  async ledger(params: { page?: number; pageSize?: number; type?: TransactionType }) {
    const page = Math.max(1, params.page ?? 1);
    const pageSize = Math.min(100, params.pageSize ?? 20);
    const where = params.type ? { type: params.type } : {};

    const [items, total] = await Promise.all([
      this.prisma.transaction.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { user: { select: { firstName: true, lastName: true } } },
      }),
      this.prisma.transaction.count({ where }),
    ]);

    return { items, total, page, pageSize, pages: Math.ceil(total / pageSize) };
  }

  /** Indicateurs du tableau de bord. */
  async dashboard() {
    const [members, activeCycles, totalSaved, activeLoans] = await Promise.all([
      this.prisma.user.count({ where: { isActive: true } }),
      this.prisma.cycle.count({ where: { status: 'ACTIVE' } }),
      this.prisma.transaction.aggregate({
        where: { type: TransactionType.CONTRIBUTION },
        _sum: { amount: true },
      }),
      this.prisma.loan.count({ where: { status: 'ACTIVE' } }),
    ]);

    return {
      members,
      activeCycles,
      totalSaved: totalSaved._sum.amount ?? new Prisma.Decimal(0),
      activeLoans,
    };
  }
}
