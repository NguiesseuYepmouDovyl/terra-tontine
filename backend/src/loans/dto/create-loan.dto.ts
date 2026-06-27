import { IsInt, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

export class CreateLoanDto {
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1, { message: 'Le montant doit être positif.' })
  principal!: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  interestRate!: number;

  @IsInt()
  @Min(1)
  @Max(120)
  termMonths!: number;

  @IsOptional()
  @IsString()
  purpose?: string;
}
