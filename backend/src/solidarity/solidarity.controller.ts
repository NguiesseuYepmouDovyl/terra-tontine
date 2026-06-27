import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { IsBoolean, IsNumber, IsString, Min, MinLength } from 'class-validator';
import { Role } from '@prisma/client';
import { SolidarityService } from './solidarity.service';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';

class ContributeDto {
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(1) amount!: number;
}
class RequestAidDto {
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(1) amount!: number;
  @IsString() @MinLength(3) reason!: string;
}
class DecideDto {
  @IsBoolean() approve!: boolean;
}

@Controller('solidarity')
@UseGuards(RolesGuard)
export class SolidarityController {
  constructor(private readonly solidarity: SolidarityService) {}

  @Get('fund')
  getFund() {
    return this.solidarity.getFund();
  }

  // Tout membre connecté peut abonder la caisse (contribution spéciale).
  @Post('fund/contribute')
  contribute(@Body() dto: ContributeDto, @CurrentUser() user: AuthUser) {
    return this.solidarity.contribute(dto.amount, user.id);
  }

  @Get('claims')
  @Roles(Role.ADMIN, Role.TRESORIER)
  listClaims() {
    return this.solidarity.listClaims();
  }

  @Post('claims')
  requestAid(@Body() dto: RequestAidDto, @CurrentUser() user: AuthUser) {
    return this.solidarity.requestAid(user.id, dto.amount, dto.reason);
  }

  @Post('claims/:id/decide')
  @Roles(Role.ADMIN, Role.TRESORIER)
  decide(@Param('id') id: string, @Body() dto: DecideDto, @CurrentUser() user: AuthUser) {
    return this.solidarity.decide(id, user.id, dto.approve);
  }
}
