import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { UsersService } from './users.service';
import { UpdateRoleDto } from './dto/update-role.dto';
import { UpdateAvatarDto } from './dto/update-avatar.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';

@Controller('users')
@UseGuards(RolesGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @Roles(Role.ADMIN, Role.TRESORIER)
  findAll() {
    return this.users.findAll();
  }

  @Post()
  @Roles(Role.ADMIN, Role.TRESORIER)
  create(@Body() dto: CreateUserDto) {
    return this.users.create(dto);
  }

  @Patch(':id/active')
  @Roles(Role.ADMIN)
  setActive(@Param('id') id: string, @Body() dto: { isActive: boolean }) {
    return this.users.setActive(id, !!dto.isActive);
  }

  // Mise à jour de son propre profil (identité). Tout utilisateur authentifié.
  @Patch('me')
  updateMyProfile(@Body() dto: UpdateProfileDto, @CurrentUser() user: AuthUser) {
    return this.users.updateProfile(user.id, dto);
  }

  // Changement de son propre mot de passe.
  @Patch('me/password')
  changeMyPassword(@Body() dto: ChangePasswordDto, @CurrentUser() user: AuthUser) {
    return this.users.changePassword(user.id, dto);
  }

  // Mise à jour de sa propre photo de profil (avatar en data URL)
  @Patch('me/avatar')
  updateMyAvatar(@Body() dto: UpdateAvatarDto, @CurrentUser() user: AuthUser) {
    return this.users.updateAvatar(user.id, dto.avatar);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.users.findOne(id, user);
  }

  @Patch(':id/role')
  @Roles(Role.ADMIN)
  updateRole(@Param('id') id: string, @Body() dto: UpdateRoleDto) {
    return this.users.updateRole(id, dto.role);
  }
}
