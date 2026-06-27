import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
} from 'class-validator';
import { CycleFrequency } from '@prisma/client';

export class CreateCycleDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsEnum(CycleFrequency)
  frequency!: CycleFrequency;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  contributionAmount!: number;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsDateString()
  startDate!: string;

  @IsInt()
  @Min(2)
  @Max(100)
  maxMembers!: number;
}
