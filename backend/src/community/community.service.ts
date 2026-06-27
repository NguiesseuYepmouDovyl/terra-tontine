import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CommunityService {
  constructor(private readonly prisma: PrismaService) {}

  listPosts() {
    return this.prisma.communityPost.findMany({
      orderBy: [{ pinned: 'desc' }, { createdAt: 'desc' }],
      include: {
        author: { select: { firstName: true, lastName: true, avatarUrl: true } },
        _count: { select: { comments: true } },
      },
    });
  }

  async getPost(id: string) {
    const post = await this.prisma.communityPost.findUnique({
      where: { id },
      include: {
        author: { select: { firstName: true, lastName: true, avatarUrl: true } },
        comments: {
          orderBy: { createdAt: 'asc' },
          include: { author: { select: { firstName: true, lastName: true, avatarUrl: true } } },
        },
      },
    });
    if (!post) throw new NotFoundException('Publication introuvable.');
    return post;
  }

  createPost(authorId: string, title: string, content: string) {
    return this.prisma.communityPost.create({ data: { authorId, title, content } });
  }

  addComment(postId: string, authorId: string, content: string) {
    return this.prisma.postComment.create({ data: { postId, authorId, content } });
  }

  // ─────────────── Assemblées ───────────────

  async listMeetings(userId: string) {
    const meetings = await this.prisma.meeting.findMany({
      orderBy: { scheduledAt: 'asc' },
      include: {
        _count: { select: { attendees: true } },
        attendees: { where: { userId }, select: { id: true } },
      },
    });
    return meetings.map((m) => ({
      id: m.id,
      title: m.title,
      description: m.description,
      location: m.location,
      scheduledAt: m.scheduledAt,
      attendeeCount: m._count.attendees,
      attending: m.attendees.length > 0,
    }));
  }

  createMeeting(data: {
    title: string;
    description?: string;
    location?: string;
    scheduledAt: string;
    createdById: string;
  }) {
    return this.prisma.meeting.create({
      data: {
        title: data.title,
        description: data.description,
        location: data.location,
        scheduledAt: new Date(data.scheduledAt),
        createdById: data.createdById,
      },
    });
  }

  /** Confirme / annule la présence (bascule) du membre à une assemblée. */
  async toggleAttendance(meetingId: string, userId: string) {
    const meeting = await this.prisma.meeting.findUnique({ where: { id: meetingId }, select: { id: true } });
    if (!meeting) throw new NotFoundException('Assemblée introuvable.');
    const existing = await this.prisma.meetingAttendance.findUnique({
      where: { meetingId_userId: { meetingId, userId } },
    });
    if (existing) {
      await this.prisma.meetingAttendance.delete({ where: { id: existing.id } });
      return { attending: false };
    }
    await this.prisma.meetingAttendance.create({ data: { meetingId, userId } });
    return { attending: true };
  }

  // ─────────────── Votes ───────────────

  async listPolls(userId: string) {
    const polls = await this.prisma.poll.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        options: { include: { _count: { select: { ballots: true } } } },
        ballots: { where: { userId }, select: { optionId: true } },
        _count: { select: { ballots: true } },
      },
    });
    return polls.map((p) => ({
      id: p.id,
      question: p.question,
      status: p.status,
      createdAt: p.createdAt,
      totalVotes: p._count.ballots,
      myOptionId: p.ballots[0]?.optionId ?? null,
      options: p.options.map((o) => ({ id: o.id, label: o.label, votes: o._count.ballots })),
    }));
  }

  createPoll(createdById: string, question: string, options: string[]) {
    return this.prisma.poll.create({
      data: {
        question,
        createdById,
        options: { create: options.map((label) => ({ label })) },
      },
      include: { options: true },
    });
  }

  /** Enregistre (ou change) le vote du membre — un seul bulletin par personne. */
  async vote(pollId: string, userId: string, optionId: string) {
    const poll = await this.prisma.poll.findUnique({ where: { id: pollId }, include: { options: true } });
    if (!poll) throw new NotFoundException('Vote introuvable.');
    if (poll.status !== 'OPEN') throw new BadRequestException('Ce vote est clôturé.');
    if (!poll.options.some((o) => o.id === optionId)) {
      throw new BadRequestException('Option de vote invalide.');
    }
    await this.prisma.ballot.upsert({
      where: { pollId_userId: { pollId, userId } },
      update: { optionId },
      create: { pollId, userId, optionId },
    });
    const polls = await this.listPolls(userId);
    return polls.find((p) => p.id === pollId);
  }

  closePoll(pollId: string) {
    return this.prisma.poll.update({ where: { id: pollId }, data: { status: 'CLOSED' } });
  }
}
