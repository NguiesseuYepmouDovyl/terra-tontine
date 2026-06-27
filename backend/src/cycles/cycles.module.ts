import { Module } from '@nestjs/common';
import { CyclesService } from './cycles.service';
import { CyclesController } from './cycles.controller';
import { ReliabilityModule } from '../reliability/reliability.module';

@Module({
  imports: [ReliabilityModule],
  providers: [CyclesService],
  controllers: [CyclesController],
  exports: [CyclesService],
})
export class CyclesModule {}
