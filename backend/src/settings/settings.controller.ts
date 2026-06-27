import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { SettingsService } from './settings.service';
import { UpdateConfigDto } from './dto/update-config.dto';
import { CreatePenaltyDto } from './dto/create-penalty.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';

/**
 * Configuration & Sanctions — module sensible réservé aux rôles ADMIN / TRESORIER.
 * La garde de rôle s'applique à tout le contrôleur.
 */
@Controller('settings')
@UseGuards(RolesGuard)
@Roles(Role.ADMIN, Role.TRESORIER)
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get('config')
  getConfig() {
    return this.settings.getConfig();
  }

  @Patch('config')
  @Roles(Role.ADMIN, Role.TRESORIER) // ajustement des règles ouvert au Trésorier aussi
  updateConfig(@Body() dto: UpdateConfigDto) {
    return this.settings.updateConfig(dto);
  }

  @Get('penalties')
  listPenalties() {
    return this.settings.listPenalties();
  }

  @Post('penalties')
  createPenalty(@Body() dto: CreatePenaltyDto) {
    return this.settings.createPenalty(dto);
  }

  @Patch('penalties/:id/waive')
  waivePenalty(@Param('id') id: string) {
    return this.settings.waivePenalty(id);
  }
}
