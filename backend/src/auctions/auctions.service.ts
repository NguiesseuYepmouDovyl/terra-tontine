import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuctionStatus, TransactionType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuctionsService {
  constructor(private readonly prisma: PrismaService) {}

  create(data: {
    cycleId: string;
    title: string;
    minBid: number;
    startsAt: string;
    endsAt: string;
  }) {
    return this.prisma.auction.create({
      data: {
        cycleId: data.cycleId,
        title: data.title,
        minBid: data.minBid,
        startsAt: new Date(data.startsAt),
        endsAt: new Date(data.endsAt),
      },
    });
  }

  findAll() {
    return this.prisma.auction.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { bids: true } } },
    });
  }

  async findOne(id: string) {
    const auction = await this.prisma.auction.findUnique({
      where: { id },
      include: {
        bids: {
          orderBy: { amount: 'desc' },
          include: { user: { select: { firstName: true, lastName: true } } },
        },
      },
    });
    if (!auction) throw new NotFoundException('Enchère introuvable.');
    return auction;
  }

  async placeBid(auctionId: string, userId: string, amount: number) {
    const auction = await this.prisma.auction.findUnique({
      where: { id: auctionId },
      include: { bids: { orderBy: { amount: 'desc' }, take: 1 } },
    });
    if (!auction) throw new NotFoundException('Enchère introuvable.');
    if (auction.status !== AuctionStatus.OPEN || new Date() > auction.endsAt) {
      throw new BadRequestException('Enchère clôturée.');
    }
    const highest = auction.bids[0]?.amount ?? auction.minBid;
    if (amount <= Number(highest)) {
      throw new BadRequestException(`L'offre doit dépasser ${highest}.`);
    }
    return this.prisma.bid.create({ data: { auctionId, userId, amount } });
  }

  /** Clôture l'enchère et attribue le pot au plus offrant. */
  async award(auctionId: string) {
    const auction = await this.prisma.auction.findUnique({
      where: { id: auctionId },
      include: { bids: { orderBy: { amount: 'desc' }, take: 1 } },
    });
    if (!auction) throw new NotFoundException('Enchère introuvable.');
    const winner = auction.bids[0];
    if (!winner) throw new BadRequestException('Aucune offre à attribuer.');

    return this.prisma.$transaction(async (tx) => {
      await tx.transaction.create({
        data: {
          type: TransactionType.AUCTION_PAYMENT,
          amount: winner.amount,
          userId: winner.userId,
          reference: auctionId,
          note: 'Attribution d\'enchère',
        },
      });
      return tx.auction.update({
        where: { id: auctionId },
        data: { status: AuctionStatus.AWARDED, winnerBidId: winner.id },
        include: { winnerBid: true },
      });
    });
  }
}
