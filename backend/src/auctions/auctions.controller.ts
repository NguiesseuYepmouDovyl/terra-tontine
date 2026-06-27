import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { IsDateString, IsNumber, IsString, Min, MinLength } from 'class-validator';
import { Role } from '@prisma/client';
import { AuctionsService } from './auctions.service';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';

class CreateAuctionDto {
  @IsString() cycleId!: string;
  @IsString() @MinLength(2) title!: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) minBid!: number;
  @IsDateString() startsAt!: string;
  @IsDateString() endsAt!: string;
}

class PlaceBidDto {
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(1) amount!: number;
}

@Controller('auctions')
@UseGuards(RolesGuard)
export class AuctionsController {
  constructor(private readonly auctions: AuctionsService) {}

  @Get()
  findAll() {
    return this.auctions.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.auctions.findOne(id);
  }

  @Post()
  @Roles(Role.ADMIN, Role.TRESORIER)
  create(@Body() dto: CreateAuctionDto) {
    return this.auctions.create(dto);
  }

  @Post(':id/bids')
  placeBid(@Param('id') id: string, @Body() dto: PlaceBidDto, @CurrentUser() user: AuthUser) {
    return this.auctions.placeBid(id, user.id, dto.amount);
  }

  @Post(':id/award')
  @Roles(Role.ADMIN, Role.TRESORIER)
  award(@Param('id') id: string) {
    return this.auctions.award(id);
  }
}
