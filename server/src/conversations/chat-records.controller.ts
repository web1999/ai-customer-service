import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { JwtPayload } from '../common/types/jwt-payload.type';
import { ConversationsService } from './conversations.service';
import { QueryChatRecordDto } from './dto/query-chat-record.dto';

@Controller('chat-records')
@UseGuards(JwtAuthGuard)
export class ChatRecordsController {
  constructor(private readonly conversationsService: ConversationsService) {}

  @Get()
  list(@Query() query: QueryChatRecordDto, @CurrentUser() user?: JwtPayload) {
    return this.conversationsService.listChatRecords(query, user);
  }

  @Get(':id')
  detail(@Param('id') id: string, @CurrentUser() user?: JwtPayload) {
    return this.conversationsService.chatRecordDetail(id, user);
  }
}
