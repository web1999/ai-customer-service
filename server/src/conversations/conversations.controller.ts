import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { JwtPayload } from '../common/types/jwt-payload.type';
import { ConversationsService } from './conversations.service';
import { QueryChatRecordDto } from './dto/query-chat-record.dto';
import { QueryConversationDto } from './dto/query-conversation.dto';

@Controller('conversations')
@UseGuards(JwtAuthGuard)
export class ConversationsController {
  constructor(private readonly conversationsService: ConversationsService) {}

  @Get()
  list(@Query() query: QueryConversationDto, @CurrentUser() user?: JwtPayload) {
    return this.conversationsService.listConversations(query, user);
  }

  @Get(':id')
  detail(@Param('id') id: string, @CurrentUser() user?: JwtPayload) {
    return this.conversationsService.conversationDetail(id, user);
  }

  @Get(':id/records')
  records(
    @Param('id') id: string,
    @Query() query: QueryChatRecordDto,
    @CurrentUser() user?: JwtPayload
  ) {
    return this.conversationsService.listConversationRecords(id, query, user);
  }
}
