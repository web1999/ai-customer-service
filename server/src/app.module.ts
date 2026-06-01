import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { BotsModule } from './bots/bots.module';
import { ChatModule } from './chat/chat.module';
import { ChannelsModule } from './channels/channels.module';
import { CommonModule } from './common/common.module';
import { appConfig } from './config/app.config';
import { cryptoConfig } from './config/crypto.config';
import { databaseConfig } from './config/database.config';
import { jwtConfig } from './config/jwt.config';
import { modelConfig } from './config/model.config';
import { DashboardModule } from './dashboard/dashboard.module';
import { PrismaModule } from './database/prisma.module';
import { KnowledgeModule } from './knowledge/knowledge.module';
import { ModelProvidersModule } from './model-providers/model-providers.module';
import { PlatformModule } from './platform/platform.module';
import { PromptsModule } from './prompts/prompts.module';
import { ConversationsModule } from './conversations/conversations.module';
import { SettingsModule } from './settings/settings.module';
import { WebChatModule } from './web-chat/web-chat.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../.env'],
      load: [appConfig, databaseConfig, jwtConfig, modelConfig, cryptoConfig]
    }),
    CommonModule,
    PrismaModule,
    AuthModule,
    BotsModule,
    ChatModule,
    ChannelsModule,
    ConversationsModule,
    DashboardModule,
    PlatformModule,
    ModelProvidersModule,
    PromptsModule,
    KnowledgeModule,
    SettingsModule,
    WebChatModule
  ],
  controllers: [AppController],
  providers: [AppService]
})
export class AppModule {}
