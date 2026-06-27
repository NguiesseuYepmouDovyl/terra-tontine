import { Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { ReliabilityService } from './reliability.service';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';

@Controller('reliability')
@UseGuards(RolesGuard)
export class ReliabilityController {
  constructor(private readonly reliability: ReliabilityService) {}

  /** Détail du score de l'utilisateur connecté. */
  @Get('me')
  myBreakdown(@CurrentUser() user: AuthUser) {
    return this.reliability.getBreakdown(user.id);
  }

  @Get(':userId')
  @Roles(Role.ADMIN, Role.TRESORIER)
  breakdown(@Param('userId') userId: string) {
    return this.reliability.getBreakdown(userId);
  }

  /** Force le recalcul de tous les scores (Trésorier/Admin). */
  @Post('recalculate')
  @Roles(Role.ADMIN, Role.TRESORIER)
  recalculateAll() {
    return this.reliability.recalculateAll().then((count) => ({ recalculated: count }));
  }
}
