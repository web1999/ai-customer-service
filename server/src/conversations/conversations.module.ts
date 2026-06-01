import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ChatRecordsController } from './chat-records.controller';
import { ConversationsController } from './conversations.controller';
import { ConversationsService } from './conversations.service';

@Module({
  imports: [AuthModule],
  controllers: [ConversationsController, ChatRecordsController],
  providers: [ConversationsService]
})
export class ConversationsModule {}
