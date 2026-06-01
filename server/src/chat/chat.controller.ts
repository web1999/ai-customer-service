import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { JwtPayload } from '../common/types/jwt-payload.type';
import { ChatService } from './chat.service';
import { FaqSearchDto } from './dto/faq-search.dto';
import { ChatReplyDto } from './dto/reply.dto';

@Controller('chat')
@UseGuards(JwtAuthGuard)
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post('reply')
  reply(@Body() dto: ChatReplyDto, @CurrentUser() user?: JwtPayload) {
    return this.chatService.reply(dto, user);
  }

  @Post('faq-search')
  faqSearch(@Body() dto: FaqSearchDto, @CurrentUser() user?: JwtPayload) {
    return this.chatService.faqSearch(dto, user);
  }
}
