import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { JwtPayload } from './strategies/jwt.strategy';

const ACCESS_COOKIE = 'access_token';
const REFRESH_COOKIE = 'refresh_token';
const ACCESS_MAX_AGE = 15 * 60 * 1000; // 15 min
const REFRESH_MAX_AGE = 7 * 24 * 60 * 60 * 1000; // 7 jours

@Injectable()
export class TokenService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  private cookieOptions(maxAge: number) {
    return {
      httpOnly: true,
      secure: this.config.get<boolean>('cookie.secure'),
      sameSite: 'strict' as const,
      domain: this.config.get<string>('cookie.domain'),
      path: '/',
      maxAge,
    };
  }

  private signAccess(payload: JwtPayload): Promise<string> {
    return this.jwt.signAsync(payload, {
      secret: this.config.get<string>('jwt.accessSecret'),
      expiresIn: this.config.get<string>('jwt.accessTtl'),
    });
  }

  private signRefresh(payload: JwtPayload): Promise<string> {
    return this.jwt.signAsync(payload, {
      secret: this.config.get<string>('jwt.refreshSecret'),
      expiresIn: this.config.get<string>('jwt.refreshTtl'),
    });
  }

  /** Émet une paire access/refresh, persiste le hash du refresh et pose les cookies. */
  async issueTokens(
    res: Response,
    user: { id: string; email: string; role: string },
    meta?: { userAgent?: string; ip?: string },
  ) {
    const payload: JwtPayload = { sub: user.id, email: user.email, role: user.role };
    const [accessToken, refreshToken] = await Promise.all([
      this.signAccess(payload),
      this.signRefresh(payload),
    ]);

    // Rotation : on stocke uniquement le hash du refresh token.
    const tokenHash = await argon2.hash(refreshToken);
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt: new Date(Date.now() + REFRESH_MAX_AGE),
        userAgent: meta?.userAgent,
        ip: meta?.ip,
      },
    });

    res.cookie(ACCESS_COOKIE, accessToken, this.cookieOptions(ACCESS_MAX_AGE));
    res.cookie(REFRESH_COOKIE, refreshToken, this.cookieOptions(REFRESH_MAX_AGE));
  }

  /** Valide un refresh token présenté contre les hash stockés (non révoqués, non expirés). */
  async validateRefreshToken(userId: string, refreshToken: string) {
    const tokens = await this.prisma.refreshToken.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
    });
    for (const t of tokens) {
      if (await argon2.verify(t.tokenHash, refreshToken)) return t;
    }
    return null;
  }

  async revokeToken(id: string) {
    await this.prisma.refreshToken.update({
      where: { id },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllForUser(userId: string) {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  clearCookies(res: Response) {
    const base = { ...this.cookieOptions(0) };
    res.clearCookie(ACCESS_COOKIE, base);
    res.clearCookie(REFRESH_COOKIE, base);
  }

  static get refreshCookieName() {
    return REFRESH_COOKIE;
  }
}
