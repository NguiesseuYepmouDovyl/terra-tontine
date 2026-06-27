import { Module } from '@nestjs/common';
import { SettingsService } from './settings.service';
import { SettingsController } from './settings.controller';
import { ReliabilityModule } from '../reliability/reliability.module';

@Module({
  imports: [ReliabilityModule],
  providers: [SettingsService],
  controllers: [SettingsController],
})
export class SettingsModule {}
