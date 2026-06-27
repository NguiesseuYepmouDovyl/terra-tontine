import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CyclesService } from './cycles.service';
import { CreateCycleDto } from './dto/create-cycle.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';

@Controller('cycles')
@UseGuards(RolesGuard)
export class CyclesController {
  constructor(private readonly cycles: CyclesService) {}

  @Post()
  @Roles(Role.ADMIN, Role.TRESORIER)
  create(@Body() dto: CreateCycleDto, @CurrentUser() user: AuthUser) {
    return this.cycles.create(user.id, dto);
  }

  @Get()
  findAll() {
    return this.cycles.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.cycles.findOne(id);
  }

  @Post(':id/join')
  join(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.cycles.join(id, user.id);
  }

  @Post(':id/activate')
  @Roles(Role.ADMIN, Role.TRESORIER)
  activate(@Param('id') id: string) {
    return this.cycles.activate(id);
  }

  // Versement du pot au bénéficiaire du tour (Trésorier/Admin).
  @Post(':id/payout')
  @Roles(Role.ADMIN, Role.TRESORIER)
  payout(@Param('id') id: string) {
    return this.cycles.payout(id);
  }

  @Get('contributions/mine')
  myContributions(@CurrentUser() user: AuthUser) {
    return this.cycles.findMyContributions(user.id);
  }

  @Post('contributions/:contributionId/pay')
  payContribution(
    @Param('contributionId') contributionId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.cycles.payContribution(contributionId, user);
  }

  // Le membre déclare son paiement (en attente de validation).
  @Post('contributions/:contributionId/declare')
  declareContribution(@Param('contributionId') contributionId: string, @CurrentUser() user: AuthUser) {
    return this.cycles.declareContribution(contributionId, user);
  }

  // Le trésorier valide la déclaration.
  @Post('contributions/:contributionId/validate')
  @Roles(Role.ADMIN, Role.TRESORIER)
  validateContribution(@Param('contributionId') contributionId: string, @CurrentUser() user: AuthUser) {
    return this.cycles.validateContribution(contributionId, user);
  }

  // Le trésorier rejette la déclaration.
  @Post('contributions/:contributionId/reject')
  @Roles(Role.ADMIN, Role.TRESORIER)
  rejectContribution(@Param('contributionId') contributionId: string) {
    return this.cycles.rejectContribution(contributionId);
  }
}
