import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';

import configuration from './config/configuration';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { CyclesModule } from './cycles/cycles.module';
import { LoansModule } from './loans/loans.module';
import { AuctionsModule } from './auctions/auctions.module';
import { SolidarityModule } from './solidarity/solidarity.module';
import { CommunityModule } from './community/community.module';
import { SettingsModule } from './settings/settings.module';
import { ReportsModule } from './reports/reports.module';
import { ReliabilityModule } from './reliability/reliability.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
    // Rate limiting global : 100 requêtes / minute par IP (surcouché sur /auth/login).
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
    PrismaModule,
    AuthModule,
    UsersModule,
    CyclesModule,
    LoansModule,
    AuctionsModule,
    SolidarityModule,
    CommunityModule,
    SettingsModule,
    ReportsModule,
    ReliabilityModule,
  ],
  providers: [
    // Authentification JWT requise par défaut (sauf routes @Public()).
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    // Limiteur de débit appliqué globalement.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
