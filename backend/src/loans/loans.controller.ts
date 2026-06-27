import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { LoansService } from './loans.service';
import { CreateLoanDto } from './dto/create-loan.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';

@Controller('loans')
@UseGuards(RolesGuard)
export class LoansController {
  constructor(private readonly loans: LoansService) {}

  /** Simulateur d'amortissement (accessible à tous les membres connectés). */
  @Post('preview')
  preview(@Body() dto: CreateLoanDto) {
    return this.loans.preview(dto);
  }

  @Post()
  create(@Body() dto: CreateLoanDto, @CurrentUser() user: AuthUser) {
    return this.loans.create(user.id, dto);
  }

  @Get()
  findAll(@CurrentUser() user: AuthUser) {
    return this.loans.findAll(user);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.loans.findOne(id, user);
  }

  @Post(':id/approve')
  @Roles(Role.ADMIN, Role.TRESORIER)
  approve(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.loans.approveAndDisburse(id, user.id);
  }

  @Post(':id/reject')
  @Roles(Role.ADMIN, Role.TRESORIER)
  reject(@Param('id') id: string) {
    return this.loans.reject(id);
  }

  @Post(':id/installments/:installmentId/pay')
  pay(
    @Param('id') id: string,
    @Param('installmentId') installmentId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.loans.payInstallment(id, installmentId, user);
  }
}
