import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ChatModule } from '../chat/chat.module';
import { ChannelsController } from './channels.controller';
import { ChannelsService } from './channels.service';
import { WechatCallbackController } from './wechat-callback.controller';

@Module({
  imports: [AuthModule, ChatModule],
  controllers: [ChannelsController, WechatCallbackController],
  providers: [ChannelsService]
})
export class ChannelsModule {}
