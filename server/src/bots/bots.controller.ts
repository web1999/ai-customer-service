import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { JwtPayload } from '../common/types/jwt-payload.type';
import { BotsService } from './bots.service';
import { CreateBotDto } from './dto/create-bot.dto';
import { QueryBotDto } from './dto/query-bot.dto';
import { UpdateBotStatusDto } from './dto/update-bot-status.dto';
import { UpdateBotDto } from './dto/update-bot.dto';

@Controller('bots')
@UseGuards(JwtAuthGuard)
export class BotsController {
  constructor(private readonly botsService: BotsService) {}

  @Get()
  list(@Query() query: QueryBotDto, @CurrentUser() user?: JwtPayload) {
    return this.botsService.list(query, user);
  }

  @Get(':id')
  detail(@Param('id') id: string, @CurrentUser() user?: JwtPayload) {
    return this.botsService.detail(id, user);
  }

  @Post()
  create(@Body() dto: CreateBotDto, @CurrentUser() user?: JwtPayload) {
    return this.botsService.create(dto, user);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateBotDto, @CurrentUser() user?: JwtPayload) {
    return this.botsService.update(id, dto, user);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateBotStatusDto,
    @CurrentUser() user?: JwtPayload
  ) {
    return this.botsService.updateStatus(id, dto.status, user);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user?: JwtPayload) {
    return this.botsService.remove(id, user);
  }
}
