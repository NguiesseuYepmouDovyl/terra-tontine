import { Module } from '@nestjs/common';
import { ReliabilityService } from './reliability.service';
import { ReliabilityController } from './reliability.controller';

@Module({
  providers: [ReliabilityService],
  controllers: [ReliabilityController],
  exports: [ReliabilityService],
})
export class ReliabilityModule {}
