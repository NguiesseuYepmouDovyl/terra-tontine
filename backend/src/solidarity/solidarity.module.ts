import { Module } from '@nestjs/common';
import { SolidarityService } from './solidarity.service';
import { SolidarityController } from './solidarity.controller';

@Module({
  providers: [SolidarityService],
  controllers: [SolidarityController],
})
export class SolidarityModule {}
