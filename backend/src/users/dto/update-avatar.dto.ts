import { IsString, Matches, MaxLength } from 'class-validator';

export class UpdateAvatarDto {
  // Image encodée en data URL (png/jpeg/webp). Limite ~700 Ko pour rester raisonnable.
  @IsString()
  @MaxLength(950000, { message: 'Image trop volumineuse (max ~700 Ko).' })
  @Matches(/^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/, {
    message: 'Format d’image invalide.',
  })
  avatar!: string;
}
