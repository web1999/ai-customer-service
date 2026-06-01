import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { ChatService } from '../chat/chat.service';
import { TenantAccessService } from '../common/services/tenant-access.service';
import { PrismaService } from '../database/prisma.service';
import { SendWebMessageDto } from './dto/send-web-message.dto';

const WEB_WIDGET_CHANNEL_TYPES = ['web_widget', 'website'];

type WebChannel = Prisma.ChannelGetPayload<{
  include: { bot: true };
}>;

type StreamMessageHandlers = {
  origin: string;
  signal?: AbortSignal;
  onDelta: (text: string) => void | Promise<void>;
};

@Injectable()
export class WebChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chatService: ChatService,
    private readonly tenantAccess: TenantAccessService
  ) {}

  async getConfig(channelKey: string, origin: string) {
    const channel = await this.findWebChannel(channelKey);
    await this.tenantAccess.assertChannelTypeAllowed(channel.tenantId, channel.channelType);
    this.assertOriginAllowed(channel, origin);

    return {
      enabled: Boolean(channel.botId && channel.bot && !channel.bot.isDeleted && channel.bot.status === 1),
      channelKey: channel.channelKey,
      title: channel.widgetTitle || channel.channelName || '在线客服',
      botName: channel.bot && !channel.bot.isDeleted ? channel.bot.botName : '',
      welcomeMessage:
        channel.widgetWelcomeMessage ||
        (channel.bot && !channel.bot.isDeleted ? channel.bot.welcomeMessage : '') ||
        '您好，我是智能客服，请问有什么可以帮您？',
      manualContact: channel.bot && !channel.bot.isDeleted ? channel.bot.manualContact : '',
      theme: {
        primaryColor: channel.widgetPrimaryColor || '#2563eb'
      }
    };
  }

  async streamMessage(dto: SendWebMessageDto, handlers: StreamMessageHandlers) {
    const channel = await this.findWebChannel(dto.channelKey);
    await this.tenantAccess.assertChannelTypeAllowed(channel.tenantId, channel.channelType);
    this.assertOriginAllowed(channel, handlers.origin);

    if (!channel.botId) {
      throw new BadRequestException('网站客服渠道未绑定机器人');
    }

    return this.chatService.streamReply(
      {
        botId: channel.botId.toString(),
        channelId: channel.id.toString(),
        externalUserId: dto.visitorId,
        externalMessageId: randomUUID(),
        message: dto.message
      },
      {
        signal: handlers.signal,
        onDelta: handlers.onDelta
      }
    );
  }

  private async findWebChannel(channelKey: string) {
    const channel = await this.prisma.channel.findFirst({
      where: {
        channelKey,
        channelType: { in: WEB_WIDGET_CHANNEL_TYPES },
        isDeleted: false,
        status: 1,
        tenant: {
          isDeleted: false,
          status: 1
        }
      },
      include: {
        bot: true
      }
    });

    if (!channel) {
      throw new BadRequestException('网站客服渠道不存在或未启用');
    }

    return channel;
  }

  private assertOriginAllowed(channel: WebChannel, origin: string) {
    const allowedOrigins = this.parseAllowedOrigins(channel);
    if (allowedOrigins.length === 0 || allowedOrigins.includes('*')) {
      return;
    }

    const normalizedOrigin = this.normalizeOrigin(origin);
    if (!normalizedOrigin || !allowedOrigins.includes(normalizedOrigin)) {
      throw new BadRequestException('当前域名未被允许接入该客服挂件');
    }
  }

  private parseAllowedOrigins(channel: WebChannel) {
    return this.toStringArray(channel.allowedOrigins)
      .map((item) => this.normalizeOrigin(item))
      .filter(Boolean);
  }

  private toStringArray(value: Prisma.JsonValue) {
    if (!Array.isArray(value)) {
      return [];
    }

    return value.filter((item): item is string => typeof item === 'string');
  }

  private normalizeOrigin(value: string) {
    const text = value.trim();
    if (!text) {
      return '';
    }
    if (text === '*') {
      return '*';
    }

    try {
      return new URL(text).origin.replace(/\/+$/, '');
    } catch {
      return text.replace(/\/+$/, '');
    }
  }
}
