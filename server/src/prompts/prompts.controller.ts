import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { JwtPayload } from '../common/types/jwt-payload.type';
import { CreatePromptDto } from './dto/create-prompt.dto';
import { QueryPromptDto } from './dto/query-prompt.dto';
import { UpdatePromptStatusDto } from './dto/update-prompt-status.dto';
import { UpdatePromptDto } from './dto/update-prompt.dto';
import { PromptsService } from './prompts.service';

@Controller('prompts')
@UseGuards(JwtAuthGuard)
export class PromptsController {
  constructor(private readonly promptsService: PromptsService) {}

  @Get()
  list(@Query() query: QueryPromptDto, @CurrentUser() user?: JwtPayload) {
    return this.promptsService.list(query, user);
  }

  @Get(':id')
  detail(@Param('id') id: string, @CurrentUser() user?: JwtPayload) {
    return this.promptsService.detail(id, user);
  }

  @Post()
  create(@Body() dto: CreatePromptDto, @CurrentUser() user?: JwtPayload) {
    return this.promptsService.create(dto, user);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdatePromptDto,
    @CurrentUser() user?: JwtPayload
  ) {
    return this.promptsService.update(id, dto, user);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdatePromptStatusDto,
    @CurrentUser() user?: JwtPayload
  ) {
    return this.promptsService.updateStatus(id, dto.status, user);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user?: JwtPayload) {
    return this.promptsService.remove(id, user);
  }
}
