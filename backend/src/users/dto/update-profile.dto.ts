import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

/** Mise à jour par l'utilisateur de son propre profil (identité). */
export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'Le prénom doit contenir au moins 2 caractères.' })
  firstName?: string;

  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'Le nom doit contenir au moins 2 caractères.' })
  lastName?: string;

  @IsOptional()
  @IsEmail({}, { message: 'Adresse e-mail invalide.' })
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30, { message: 'Numéro de téléphone trop long.' })
  phone?: string;
}
