import { Injectable, NotFoundException } from '@nestjs/common';
import { PenaltyStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ReliabilityService } from '../reliability/reliability.service';
import { UpdateConfigDto } from './dto/update-config.dto';
import { CreatePenaltyDto } from './dto/create-penalty.dto';

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reliability: ReliabilityService,
  ) {}

  /** Configuration singleton (créée à la volée si absente). */
  async getConfig() {
    const existing = await this.prisma.associationConfig.findFirst();
    return existing ?? this.prisma.associationConfig.create({ data: {} });
  }

  async updateConfig(dto: UpdateConfigDto) {
    const config = await this.getConfig();
    return this.prisma.associationConfig.update({ where: { id: config.id }, data: dto });
  }

  listPenalties() {
    return this.prisma.penalty.findMany({
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { firstName: true, lastName: true } } },
    });
  }

  async createPenalty(dto: CreatePenaltyDto) {
    const penalty = await this.prisma.penalty.create({
      data: {
        userId: dto.userId,
        cycleId: dto.cycleId,
        amount: dto.amount,
        reason: dto.reason,
      },
    });
    await this.reliability.recalculate(dto.userId); // une sanction impacte le score
    return penalty;
  }

  async waivePenalty(id: string) {
    const penalty = await this.prisma.penalty.findUnique({ where: { id } });
    if (!penalty) throw new NotFoundException('Sanction introuvable.');
    const updated = await this.prisma.penalty.update({
      where: { id },
      data: { status: PenaltyStatus.WAIVED },
    });
    await this.reliability.recalculate(penalty.userId);
    return updated;
  }
}
