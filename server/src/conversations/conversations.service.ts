import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TenantContextService } from '../common/services/tenant-context.service';
import { JwtPayload } from '../common/types/jwt-payload.type';
import { PrismaService } from '../database/prisma.service';
import { QueryChatRecordDto } from './dto/query-chat-record.dto';
import { QueryConversationDto } from './dto/query-conversation.dto';

type ChatRecordWithRelations = Prisma.ChatRecordGetPayload<{
  include: {
    channel: true;
    bot: true;
    model: true;
    prompt: true;
    hitFaq: true;
  };
}>;

type ConversationWithRelations = Prisma.ConversationGetPayload<{
  include: {
    channel: true;
    bot: true;
    channelUser: true;
  };
}>;

@Injectable()
export class ConversationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService
  ) {}

  async listChatRecords(query: QueryChatRecordDto, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    const page = query.page || 1;
    const pageSize = query.pageSize || 20;
    const where = this.buildChatRecordWhere(query, tenantId);

    const [items, total] = await this.prisma.$transaction([
      this.prisma.chatRecord.findMany({
        where,
        include: this.chatRecordInclude(),
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      this.prisma.chatRecord.count({ where })
    ]);

    return {
      items: items.map((item) => this.toSafeChatRecord(item)),
      total,
      page,
      pageSize
    };
  }

  async chatRecordDetail(idText: string, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    const record = await this.prisma.chatRecord.findFirst({
      where: {
        id: this.parseId(idText),
        tenantId,
        isDeleted: false
      },
      include: this.chatRecordInclude()
    });

    if (!record) {
      throw new NotFoundException('回复记录不存在');
    }

    return this.toSafeChatRecord(record);
  }

  async listConversations(query: QueryConversationDto, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    const page = query.page || 1;
    const pageSize = query.pageSize || 20;
    const where = this.buildConversationWhere(query, tenantId);

    const [items, total] = await this.prisma.$transaction([
      this.prisma.conversation.findMany({
        where,
        include: this.conversationInclude(),
        orderBy: [{ lastMessageAt: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      this.prisma.conversation.count({ where })
    ]);

    return {
      items: items.map((item) => this.toSafeConversation(item)),
      total,
      page,
      pageSize
    };
  }

  async conversationDetail(idText: string, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    const conversation = await this.findConversation(this.parseId(idText), tenantId);
    return this.toSafeConversation(conversation);
  }

  async listConversationRecords(idText: string, query: QueryChatRecordDto, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    const conversationId = this.parseId(idText);
    await this.findConversation(conversationId, tenantId);

    const page = query.page || 1;
    const pageSize = query.pageSize || 20;
    const where = {
      ...this.buildChatRecordWhere(query, tenantId),
      conversationId
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.chatRecord.findMany({
        where,
        include: this.chatRecordInclude(),
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      this.prisma.chatRecord.count({ where })
    ]);

    return {
      items: items.map((item) => this.toSafeChatRecord(item)),
      total,
      page,
      pageSize
    };
  }

  private buildChatRecordWhere(
    query: QueryChatRecordDto,
    tenantId?: bigint
  ): Prisma.ChatRecordWhereInput {
    const where: Prisma.ChatRecordWhereInput = {
      isDeleted: false
    };
    if (tenantId) {
      where.tenantId = tenantId;
    }

    if (query.keyword) {
      where.OR = [
        { userQuestion: { contains: query.keyword, mode: 'insensitive' } },
        { aiReply: { contains: query.keyword, mode: 'insensitive' } },
        { externalUserId: { contains: query.keyword, mode: 'insensitive' } },
        { errorMessage: { contains: query.keyword, mode: 'insensitive' } }
      ];
    }
    if (query.channelId) where.channelId = this.parseId(query.channelId);
    if (query.botId) where.botId = this.parseId(query.botId);
    if (query.isSuccess !== undefined) where.isSuccess = query.isSuccess;
    if (query.isFallback !== undefined) where.isFallback = query.isFallback;
    if (query.fallbackType) where.fallbackType = query.fallbackType;
    if (query.isNeedHuman !== undefined) where.isNeedHuman = query.isNeedHuman;

    const createdAt = this.buildDateRange(query.startDate, query.endDate);
    if (createdAt) where.createdAt = createdAt;

    return where;
  }

  private buildConversationWhere(
    query: QueryConversationDto,
    tenantId?: bigint
  ): Prisma.ConversationWhereInput {
    const where: Prisma.ConversationWhereInput = {
      isDeleted: false
    };
    if (tenantId) {
      where.tenantId = tenantId;
    }

    if (query.keyword) {
      where.OR = [
        { externalUserId: { contains: query.keyword, mode: 'insensitive' } },
        { remark: { contains: query.keyword, mode: 'insensitive' } },
        { channel: { channelName: { contains: query.keyword, mode: 'insensitive' } } },
        { bot: { botName: { contains: query.keyword, mode: 'insensitive' } } }
      ];
    }
    if (query.channelId) where.channelId = this.parseId(query.channelId);
    if (query.botId) where.botId = this.parseId(query.botId);
    if (query.status !== undefined) where.status = query.status;

    return where;
  }

  private buildDateRange(startDate?: string, endDate?: string): Prisma.DateTimeFilter | null {
    const range: Prisma.DateTimeFilter = {};
    if (startDate) {
      const start = new Date(startDate);
      if (!Number.isNaN(start.getTime())) range.gte = start;
    }
    if (endDate) {
      const end = new Date(endDate);
      if (!Number.isNaN(end.getTime())) range.lte = end;
    }

    return Object.keys(range).length > 0 ? range : null;
  }

  private async findConversation(id: bigint, tenantId?: bigint) {
    const conversation = await this.prisma.conversation.findFirst({
      where: {
        id,
        ...(tenantId ? { tenantId } : {}),
        isDeleted: false
      },
      include: this.conversationInclude()
    });

    if (!conversation) {
      throw new NotFoundException('会话不存在');
    }

    return conversation;
  }

  private chatRecordInclude() {
    return {
      channel: true,
      bot: true,
      model: true,
      prompt: true,
      hitFaq: true
    } satisfies Prisma.ChatRecordInclude;
  }

  private conversationInclude() {
    return {
      channel: true,
      bot: true,
      channelUser: true
    } satisfies Prisma.ConversationInclude;
  }

  private parseId(idText: string) {
    if (!/^\d+$/.test(idText)) {
      throw new BadRequestException('ID 格式不正确');
    }

    return BigInt(idText);
  }

  private toSafeChatRecord(record: ChatRecordWithRelations) {
    return {
      id: record.id.toString(),
      conversationId: record.conversationId?.toString() || '',
      channelId: record.channelId?.toString() || '',
      channelName: record.channel && !record.channel.isDeleted ? record.channel.channelName : '',
      botId: record.botId?.toString() || '',
      botName: record.bot && !record.bot.isDeleted ? record.bot.botName : '',
      modelId: record.modelId?.toString() || '',
      modelName: record.model && !record.model.isDeleted ? record.model.configName : '',
      promptId: record.promptId?.toString() || '',
      promptName: record.prompt && !record.prompt.isDeleted ? record.prompt.promptName : '',
      hitFaqId: record.hitFaqId?.toString() || '',
      hitFaqQuestion: record.hitFaq && !record.hitFaq.isDeleted ? record.hitFaq.question : '',
      externalUserId: record.externalUserId,
      externalMessageId: record.externalMessageId,
      messageType: record.messageType,
      userQuestion: record.userQuestion,
      aiReply: record.aiReply,
      hitFaqIds: record.hitFaqIds,
      hitFaqText: record.hitFaqText,
      replyMode: record.replyMode,
      isSuccess: record.isSuccess,
      isFallback: record.isFallback,
      fallbackType: record.fallbackType,
      isNeedHuman: record.isNeedHuman,
      errorMessage: record.errorMessage,
      latencyMs: record.latencyMs,
      promptTokens: record.promptTokens,
      completionTokens: record.completionTokens,
      totalTokens: record.totalTokens,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt
    };
  }

  private toSafeConversation(conversation: ConversationWithRelations) {
    return {
      id: conversation.id.toString(),
      channelId: conversation.channelId.toString(),
      channelName:
        conversation.channel && !conversation.channel.isDeleted ? conversation.channel.channelName : '',
      botId: conversation.botId?.toString() || '',
      botName: conversation.bot && !conversation.bot.isDeleted ? conversation.bot.botName : '',
      channelUserId: conversation.channelUserId?.toString() || '',
      externalUserId: conversation.externalUserId,
      nickname:
        conversation.channelUser && !conversation.channelUser.isDeleted
          ? conversation.channelUser.nickname
          : '',
      lastMessageAt: conversation.lastMessageAt,
      messageCount: conversation.messageCount,
      status: conversation.status,
      createdAt: conversation.createdAt,
      updatedAt: conversation.updatedAt,
      remark: conversation.remark
    };
  }
}
