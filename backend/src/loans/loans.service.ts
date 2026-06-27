import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  InstallmentStatus,
  LoanStatus,
  Role,
  TransactionType,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ReliabilityService } from '../reliability/reliability.service';
import { CreateLoanDto } from './dto/create-loan.dto';
import { buildAmortizationSchedule } from './amortization';

function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}

@Injectable()
export class LoansService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reliability: ReliabilityService,
  ) {}

  /** Simulateur : calcule l'amortissement sans rien enregistrer. */
  preview(dto: CreateLoanDto) {
    const result = buildAmortizationSchedule(dto.principal, dto.interestRate, dto.termMonths);
    return {
      principal: dto.principal,
      interestRate: dto.interestRate,
      termMonths: dto.termMonths,
      monthlyPayment: result.monthlyPayment,
      totalInterest: result.totalInterest,
      totalRepayment: result.totalRepayment,
      schedule: result.schedule,
    };
  }

  async create(userId: string, dto: CreateLoanDto) {
    return this.prisma.loan.create({
      data: {
        userId,
        principal: dto.principal,
        interestRate: dto.interestRate,
        termMonths: dto.termMonths,
        purpose: dto.purpose,
        status: LoanStatus.PENDING,
      },
    });
  }

  findAll(requester: { id: string; role: string }) {
    const where = requester.role === Role.MEMBRE ? { userId: requester.id } : {};
    return this.prisma.loan.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { firstName: true, lastName: true } } },
    });
  }

  async findOne(id: string, requester: { id: string; role: string }) {
    const loan = await this.prisma.loan.findUnique({
      where: { id },
      include: { installments: { orderBy: { sequence: 'asc' } } },
    });
    if (!loan) throw new NotFoundException('Prêt introuvable.');
    if (requester.role === Role.MEMBRE && loan.userId !== requester.id) {
      throw new ForbiddenException('Accès refusé.');
    }
    return loan;
  }

  /**
   * Approuve et décaisse un prêt : génère le tableau d'amortissement et
   * enregistre la transaction de décaissement — le tout dans une transaction ACID.
   */
  async approveAndDisburse(id: string, approverId: string) {
    const loan = await this.prisma.loan.findUnique({ where: { id } });
    if (!loan) throw new NotFoundException('Prêt introuvable.');
    if (loan.status !== LoanStatus.PENDING) {
      throw new BadRequestException('Seuls les prêts en attente peuvent être approuvés.');
    }

    const { schedule } = buildAmortizationSchedule(
      loan.principal,
      loan.interestRate,
      loan.termMonths,
    );
    const disbursedAt = new Date();

    return this.prisma.$transaction(async (tx) => {
      await tx.loanInstallment.createMany({
        data: schedule.map((line) => ({
          loanId: loan.id,
          sequence: line.sequence,
          dueDate: addMonths(disbursedAt, line.sequence),
          principalDue: line.principalDue,
          interestDue: line.interestDue,
          totalDue: line.totalDue,
          balanceAfter: line.balanceAfter,
        })),
      });

      await tx.transaction.create({
        data: {
          type: TransactionType.LOAN_DISBURSEMENT,
          amount: loan.principal,
          userId: loan.userId,
          reference: loan.id,
          note: 'Décaissement de prêt',
        },
      });

      return tx.loan.update({
        where: { id: loan.id },
        data: { status: LoanStatus.ACTIVE, approvedById: approverId, disbursedAt },
        include: { installments: { orderBy: { sequence: 'asc' } } },
      });
    });
  }

  async reject(id: string) {
    const loan = await this.prisma.loan.findUnique({ where: { id } });
    if (!loan) throw new NotFoundException('Prêt introuvable.');
    if (loan.status !== LoanStatus.PENDING) {
      throw new BadRequestException('Ce prêt ne peut plus être rejeté.');
    }
    return this.prisma.loan.update({ where: { id }, data: { status: LoanStatus.REJECTED } });
  }

  /** Enregistre le paiement d'une échéance et met à jour le score de fiabilité. */
  async payInstallment(loanId: string, installmentId: string, requester: { id: string; role: string }) {
    const installment = await this.prisma.loanInstallment.findUnique({
      where: { id: installmentId },
      include: { loan: true },
    });
    if (!installment || installment.loanId !== loanId) {
      throw new NotFoundException('Échéance introuvable.');
    }
    if (requester.role === Role.MEMBRE && installment.loan.userId !== requester.id) {
      throw new ForbiddenException('Accès refusé.');
    }
    if (installment.status === InstallmentStatus.PAID) {
      throw new BadRequestException('Échéance déjà réglée.');
    }

    const now = new Date();
    const status = now > installment.dueDate ? InstallmentStatus.LATE : InstallmentStatus.PAID;

    await this.prisma.$transaction(async (tx) => {
      await tx.loanInstallment.update({
        where: { id: installmentId },
        data: { status, paidDate: now },
      });
      await tx.transaction.create({
        data: {
          type: TransactionType.LOAN_REPAYMENT,
          amount: installment.totalDue,
          userId: installment.loan.userId,
          reference: loanId,
          note: `Remboursement échéance #${installment.sequence}`,
        },
      });

      // Prêt soldé si toutes les échéances sont réglées.
      const remaining = await tx.loanInstallment.count({
        where: { loanId, status: { notIn: [InstallmentStatus.PAID, InstallmentStatus.LATE] } },
      });
      if (remaining === 0) {
        await tx.loan.update({ where: { id: loanId }, data: { status: LoanStatus.REPAID } });
      }
    });

    await this.reliability.recalculate(installment.loan.userId);
    return this.findOne(loanId, requester);
  }
}
