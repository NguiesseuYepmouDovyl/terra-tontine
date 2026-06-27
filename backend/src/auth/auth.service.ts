import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { Request, Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { TokenService } from './token.service';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  private publicUser(u: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    phone: string | null;
    role: string;
    avatarUrl: string | null;
    reliabilityScore: number;
  }) {
    return {
      id: u.id,
      email: u.email,
      firstName: u.firstName,
      lastName: u.lastName,
      phone: u.phone,
      role: u.role,
      avatarUrl: u.avatarUrl,
      reliabilityScore: u.reliabilityScore,
    };
  }

  async login(dto: LoginDto, res: Response, req: Request) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    // Vérification en temps quasi-constant : on hache même si l'utilisateur n'existe pas.
    const valid = user
      ? await argon2.verify(user.passwordHash, dto.password)
      : await argon2
          .hash(dto.password)
          .then(() => false)
          .catch(() => false);

    if (!user || !valid || !user.isActive) {
      throw new UnauthorizedException('Identifiants incorrects.');
    }

    await this.tokens.issueTokens(res, user, {
      userAgent: req.headers['user-agent'],
      ip: req.ip,
    });
    return { user: this.publicUser(user) };
  }

  async refresh(req: Request, res: Response) {
    const refreshToken = req.cookies?.[TokenService.refreshCookieName];
    if (!refreshToken) throw new UnauthorizedException('Refresh token manquant.');

    let payload: { sub: string };
    try {
      payload = await this.jwt.verifyAsync(refreshToken, {
        secret: this.config.get<string>('jwt.refreshSecret'),
      });
    } catch {
      throw new UnauthorizedException('Session expirée.');
    }

    const stored = await this.tokens.validateRefreshToken(payload.sub, refreshToken);
    if (!stored) throw new UnauthorizedException('Session invalide.');

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.isActive) throw new UnauthorizedException();

    // Rotation : on révoque l'ancien et on émet une nouvelle paire.
    await this.tokens.revokeToken(stored.id);
    await this.tokens.issueTokens(res, user, {
      userAgent: req.headers['user-agent'],
      ip: req.ip,
    });
    return { user: this.publicUser(user) };
  }

  async logout(req: Request, res: Response) {
    const refreshToken = req.cookies?.[TokenService.refreshCookieName];
    if (refreshToken) {
      try {
        const payload = await this.jwt.verifyAsync<{ sub: string }>(refreshToken, {
          secret: this.config.get<string>('jwt.refreshSecret'),
        });
        const stored = await this.tokens.validateRefreshToken(payload.sub, refreshToken);
        if (stored) await this.tokens.revokeToken(stored.id);
      } catch {
        /* token déjà invalide : on ignore */
      }
    }
    this.tokens.clearCookies(res);
    return { success: true };
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException();
    return this.publicUser(user);
  }
}
