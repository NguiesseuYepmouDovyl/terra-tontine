import { IsNumber, IsOptional, IsString, Min, MinLength } from 'class-validator';

export class CreatePenaltyDto {
  @IsString()
  userId!: string;

  @IsOptional()
  @IsString()
  cycleId?: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  amount!: number;

  @IsString()
  @MinLength(3)
  reason!: string;
}
