import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { JwtPayload } from '../common/types/jwt-payload.type';
import { ChannelsService } from './channels.service';
import { CreateChannelDto } from './dto/create-channel.dto';
import { QueryChannelDto } from './dto/query-channel.dto';
import { UpdateChannelStatusDto } from './dto/update-channel-status.dto';
import { UpdateChannelDto } from './dto/update-channel.dto';

@Controller('channels')
@UseGuards(JwtAuthGuard)
export class ChannelsController {
  constructor(private readonly channelsService: ChannelsService) {}

  @Get()
  list(@Query() query: QueryChannelDto, @CurrentUser() user?: JwtPayload) {
    return this.channelsService.list(query, user);
  }

  @Get(':id/callback-url')
  callbackUrl(@Param('id') id: string, @CurrentUser() user?: JwtPayload) {
    return this.channelsService.callbackUrl(id, user);
  }

  @Get(':id')
  detail(@Param('id') id: string, @CurrentUser() user?: JwtPayload) {
    return this.channelsService.detail(id, user);
  }

  @Post()
  create(@Body() dto: CreateChannelDto, @CurrentUser() user?: JwtPayload) {
    return this.channelsService.create(dto, user);
  }

  @Post(':id/test')
  test(@Param('id') id: string, @CurrentUser() user?: JwtPayload) {
    return this.channelsService.test(id, user);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateChannelDto,
    @CurrentUser() user?: JwtPayload
  ) {
    return this.channelsService.update(id, dto, user);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateChannelStatusDto,
    @CurrentUser() user?: JwtPayload
  ) {
    return this.channelsService.updateStatus(id, dto.status, user);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user?: JwtPayload) {
    return this.channelsService.remove(id, user);
  }
}
