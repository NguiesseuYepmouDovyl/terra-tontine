import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { Role, TransactionType } from '@prisma/client';
import { ReportsService } from './reports.service';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';

@Controller('reports')
@UseGuards(RolesGuard)
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  // Indicateurs du tableau de bord — accessible à tout membre connecté.
  @Get('dashboard')
  dashboard() {
    return this.reports.dashboard();
  }

  @Get('summary')
  @Roles(Role.ADMIN, Role.TRESORIER)
  summary() {
    return this.reports.summary();
  }

  @Get('transactions')
  @Roles(Role.ADMIN, Role.TRESORIER)
  ledger(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('type') type?: TransactionType,
  ) {
    return this.reports.ledger({
      page: page ? parseInt(page, 10) : undefined,
      pageSize: pageSize ? parseInt(pageSize, 10) : undefined,
      type,
    });
  }
}
