import { Module } from '@nestjs/common';
import { ChatModule } from '../chat/chat.module';
import { PrismaModule } from '../database/prisma.module';
import { WebChatController } from './web-chat.controller';
import { WebChatService } from './web-chat.service';

@Module({
  imports: [ChatModule, PrismaModule],
  controllers: [WebChatController],
  providers: [WebChatService]
})
export class WebChatModule {}
