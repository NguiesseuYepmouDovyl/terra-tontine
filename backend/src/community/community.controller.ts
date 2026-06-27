import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { Role } from '@prisma/client';
import { CommunityService } from './community.service';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';

class CreatePostDto {
  @IsString() @MinLength(2) title!: string;
  @IsString() @MinLength(1) content!: string;
}
class CreateCommentDto {
  @IsString() @MinLength(1) content!: string;
}
class CreateMeetingDto {
  @IsString() @MinLength(2) title!: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() location?: string;
  @IsDateString() scheduledAt!: string;
}
class CreatePollDto {
  @IsString() @MinLength(2) question!: string;
  @IsArray() @ArrayMinSize(2) @IsString({ each: true }) options!: string[];
}
class VoteDto {
  @IsString() optionId!: string;
}

@Controller('community')
@UseGuards(RolesGuard)
export class CommunityController {
  constructor(private readonly community: CommunityService) {}

  // ── Publications ──
  @Get('posts')
  listPosts() {
    return this.community.listPosts();
  }

  @Get('posts/:id')
  getPost(@Param('id') id: string) {
    return this.community.getPost(id);
  }

  @Post('posts')
  createPost(@Body() dto: CreatePostDto, @CurrentUser() user: AuthUser) {
    return this.community.createPost(user.id, dto.title, dto.content);
  }

  @Post('posts/:id/comments')
  addComment(@Param('id') id: string, @Body() dto: CreateCommentDto, @CurrentUser() user: AuthUser) {
    return this.community.addComment(id, user.id, dto.content);
  }

  // ── Assemblées ──
  @Get('meetings')
  listMeetings(@CurrentUser() user: AuthUser) {
    return this.community.listMeetings(user.id);
  }

  @Post('meetings')
  @Roles(Role.ADMIN, Role.TRESORIER)
  createMeeting(@Body() dto: CreateMeetingDto, @CurrentUser() user: AuthUser) {
    return this.community.createMeeting({ ...dto, createdById: user.id });
  }

  @Post('meetings/:id/attend')
  attendMeeting(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.community.toggleAttendance(id, user.id);
  }

  // ── Votes ──
  @Get('polls')
  listPolls(@CurrentUser() user: AuthUser) {
    return this.community.listPolls(user.id);
  }

  @Post('polls')
  @Roles(Role.ADMIN, Role.TRESORIER)
  createPoll(@Body() dto: CreatePollDto, @CurrentUser() user: AuthUser) {
    return this.community.createPoll(user.id, dto.question, dto.options);
  }

  @Post('polls/:id/vote')
  vote(@Param('id') id: string, @Body() dto: VoteDto, @CurrentUser() user: AuthUser) {
    return this.community.vote(id, user.id, dto.optionId);
  }

  @Post('polls/:id/close')
  @Roles(Role.ADMIN, Role.TRESORIER)
  closePoll(@Param('id') id: string) {
    return this.community.closePoll(id);
  }
}
