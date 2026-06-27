import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import * as argon2 from 'argon2';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ChangePasswordDto } from './dto/change-password.dto';

const PUBLIC_SELECT = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  role: true,
  reliabilityScore: true,
  avatarUrl: true,
  isActive: true,
  createdAt: true,
} as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.user.findMany({
      select: PUBLIC_SELECT,
      orderBy: { createdAt: 'desc' },
    });
  }

  // Création par un admin/trésorier — n'ouvre PAS de session (contrairement à /auth/register).
  async create(dto: CreateUserDto) {
    const exists = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (exists) throw new ConflictException('Un compte existe déjà avec cet e-mail.');
    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id });
    return this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash,
        firstName: dto.firstName,
        lastName: dto.lastName,
        phone: dto.phone,
        role: dto.role ?? Role.MEMBRE,
        avatarUrl: dto.avatar,
      },
      select: PUBLIC_SELECT,
    });
  }

  async findOne(id: string, requester: { id: string; role: string }) {
    // Un membre ne peut consulter que son propre profil.
    if (requester.role === Role.MEMBRE && requester.id !== id) {
      throw new ForbiddenException('Accès refusé.');
    }
    const user = await this.prisma.user.findUnique({ where: { id }, select: PUBLIC_SELECT });
    if (!user) throw new NotFoundException('Utilisateur introuvable.');
    return user;
  }

  async updateRole(id: string, role: Role) {
    await this.ensureExists(id);
    return this.prisma.user.update({
      where: { id },
      data: { role },
      select: PUBLIC_SELECT,
    });
  }

  // Mise à jour par l'utilisateur de son propre profil (identité).
  async updateProfile(id: string, dto: UpdateProfileDto) {
    await this.ensureExists(id);
    if (dto.email) {
      const other = await this.prisma.user.findUnique({ where: { email: dto.email } });
      if (other && other.id !== id) {
        throw new ConflictException('Un compte existe déjà avec cet e-mail.');
      }
    }
    return this.prisma.user.update({
      where: { id },
      // Prisma ignore les champs `undefined` : seuls les champs fournis sont modifiés.
      data: {
        firstName: dto.firstName,
        lastName: dto.lastName,
        email: dto.email,
        phone: dto.phone,
      },
      select: PUBLIC_SELECT,
    });
  }

  // Changement du mot de passe : vérifie l'ancien avant d'enregistrer le nouveau.
  async changePassword(id: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('Utilisateur introuvable.');
    const valid = await argon2.verify(user.passwordHash, dto.currentPassword);
    // 400 (et non 401) pour ne pas déclencher le refresh auto du client.
    if (!valid) throw new BadRequestException('Mot de passe actuel incorrect.');
    const passwordHash = await argon2.hash(dto.newPassword, { type: argon2.argon2id });
    await this.prisma.user.update({ where: { id }, data: { passwordHash } });
    return { success: true };
  }

  async updateAvatar(id: string, avatar: string) {
    return this.prisma.user.update({
      where: { id },
      data: { avatarUrl: avatar },
      select: PUBLIC_SELECT,
    });
  }

  async setActive(id: string, isActive: boolean) {
    await this.ensureExists(id);
    return this.prisma.user.update({
      where: { id },
      data: { isActive },
      select: PUBLIC_SELECT,
    });
  }

  private async ensureExists(id: string) {
    const exists = await this.prisma.user.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw new NotFoundException('Utilisateur introuvable.');
  }
}
