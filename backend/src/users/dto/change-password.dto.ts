import { IsString, MinLength } from 'class-validator';

/** Changement par l'utilisateur de son propre mot de passe. */
export class ChangePasswordDto {
  @IsString()
  currentPassword!: string;

  @IsString()
  @MinLength(8, { message: 'Le nouveau mot de passe doit contenir au moins 8 caractères.' })
  newPassword!: string;
}
