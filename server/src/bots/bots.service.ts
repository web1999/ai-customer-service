import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TenantAccessService } from '../common/services/tenant-access.service';
import { TenantContextService } from '../common/services/tenant-context.service';
import { JwtPayload } from '../common/types/jwt-payload.type';
import { PrismaService } from '../database/prisma.service';
import { CreateBotDto } from './dto/create-bot.dto';
import { QueryBotDto } from './dto/query-bot.dto';
import { UpdateBotDto } from './dto/update-bot.dto';

type BotWithRelations = Prisma.BotGetPayload<{
  include: {
    model: true;
    prompt: true;
    knowledgeLinks: {
      where: { isDeleted: false };
      orderBy: { sortOrder: 'asc' };
      include: { base: true };
    };
  };
}>;

@Injectable()
export class BotsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
    private readonly tenantAccess: TenantAccessService
  ) {}

  async list(query: QueryBotDto, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user, query.tenantId);
    const page = query.page || 1;
    const pageSize = query.pageSize || 20;
    const where = this.buildWhere(query, tenantId);

    const [items, total] = await this.prisma.$transaction([
      this.prisma.bot.findMany({
        where,
        include: this.includeRelations(),
        orderBy: [{ createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      this.prisma.bot.count({ where })
    ]);

    return {
      items: items.map((item) => this.toSafeBot(item)),
      total,
      page,
      pageSize
    };
  }

  async detail(idText: string, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    const bot = await this.findActiveById(this.parseId(idText), tenantId);
    return this.toSafeBot(bot);
  }

  async create(dto: CreateBotDto, user?: JwtPayload) {
    const tenantId = this.tenantContext.requireTenant(user);
    const currentCount = await this.prisma.bot.count({
      where: { tenantId, isDeleted: false }
    });
    await this.tenantAccess.assertLimit(tenantId, 'maxBots', currentCount, '机器人');

    const modelId = await this.validateModelId(dto.modelId, tenantId);
    const promptId = await this.validatePromptId(dto.promptId, tenantId);
    const knowledgeBaseIds = await this.validateKnowledgeBaseIds(
      dto.knowledgeBaseIds || [],
      tenantId
    );

    const bot = await this.prisma.$transaction(async (tx) => {
      const created = await tx.bot.create({
        data: {
          tenantId,
          botName: dto.botName,
          description: dto.description || '',
          welcomeMessage: dto.welcomeMessage || '',
          defaultReply: dto.defaultReply || '',
          manualContact: dto.manualContact || '',
          fallbackReply: dto.fallbackReply || '',
          modelId,
          promptId,
          replyMode: dto.replyMode || 'faq_chat',
          unknownAnswerMode: dto.unknownAnswerMode || 'fallback_only',
          isAiEnabled: dto.isAiEnabled ?? true,
          status: dto.status ?? 1,
          remark: dto.remark || ''
        }
      });

      await this.replaceKnowledgeLinks(tx, created.id, tenantId, knowledgeBaseIds);

      return tx.bot.findFirstOrThrow({
        where: { id: created.id },
        include: this.includeRelations()
      });
    });

    return this.toSafeBot(bot);
  }

  async update(idText: string, dto: UpdateBotDto, user?: JwtPayload) {
    const scopeTenantId = this.tenantContext.resolveTenantScope(user);
    const id = this.parseId(idText);
    const existing = await this.findActiveById(id, scopeTenantId);
    const tenantId = existing.tenantId;

    const modelId =
      dto.modelId !== undefined ? await this.validateModelId(dto.modelId, tenantId) : undefined;
    const promptId =
      dto.promptId !== undefined ? await this.validatePromptId(dto.promptId, tenantId) : undefined;
    const knowledgeBaseIds =
      dto.knowledgeBaseIds !== undefined
        ? await this.validateKnowledgeBaseIds(dto.knowledgeBaseIds, tenantId)
        : undefined;

    const bot = await this.prisma.$transaction(async (tx) => {
      const data: Prisma.BotUpdateInput = {};
      if (dto.botName !== undefined) data.botName = dto.botName;
      if (dto.description !== undefined) data.description = dto.description;
      if (dto.welcomeMessage !== undefined) data.welcomeMessage = dto.welcomeMessage;
      if (dto.defaultReply !== undefined) data.defaultReply = dto.defaultReply;
      if (dto.manualContact !== undefined) data.manualContact = dto.manualContact;
      if (dto.fallbackReply !== undefined) data.fallbackReply = dto.fallbackReply;
      if (dto.modelId !== undefined) {
        data.model = modelId ? { connect: { id: modelId } } : { disconnect: true };
      }
      if (dto.promptId !== undefined) {
        data.prompt = promptId ? { connect: { id: promptId } } : { disconnect: true };
      }
      if (dto.replyMode !== undefined) data.replyMode = dto.replyMode;
      if (dto.unknownAnswerMode !== undefined) data.unknownAnswerMode = dto.unknownAnswerMode;
      if (dto.isAiEnabled !== undefined) data.isAiEnabled = dto.isAiEnabled;
      if (dto.status !== undefined) data.status = dto.status;
      if (dto.remark !== undefined) data.remark = dto.remark;

      await tx.bot.update({
        where: { id },
        data
      });

      if (knowledgeBaseIds !== undefined) {
        await this.replaceKnowledgeLinks(tx, id, tenantId, knowledgeBaseIds);
      }

      const updated = await tx.bot.findFirstOrThrow({
        where: { id, tenantId },
        include: this.includeRelations()
      });
      if ((dto.status ?? updated.status) === 1) {
        this.assertBotCanEnable(updated);
      }

      return updated;
    });

    return this.toSafeBot(bot);
  }

  async updateStatus(idText: string, status: number, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    const id = this.parseId(idText);
    const existing = await this.findActiveById(id, tenantId);
    if (status === 1) {
      this.assertBotCanEnable(existing);
    }

    const bot = await this.prisma.bot.update({
      where: { id },
      data: { status },
      include: this.includeRelations()
    });

    return this.toSafeBot(bot);
  }

  async remove(idText: string, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    const id = this.parseId(idText);
    await this.findActiveById(id, tenantId);

    await this.prisma.$transaction([
      this.prisma.botKnowledge.deleteMany({
        where: { botId: id }
      }),
      this.prisma.bot.update({
        where: { id },
        data: { isDeleted: true }
      })
    ]);

    return { success: true };
  }

  private buildWhere(query: QueryBotDto, tenantId?: bigint): Prisma.BotWhereInput {
    const where: Prisma.BotWhereInput = {
      isDeleted: false
    };
    if (tenantId) {
      where.tenantId = tenantId;
    }

    if (query.keyword) {
      where.OR = [
        { botName: { contains: query.keyword, mode: 'insensitive' } },
        { description: { contains: query.keyword, mode: 'insensitive' } },
        { manualContact: { contains: query.keyword, mode: 'insensitive' } }
      ];
    }

    if (query.replyMode) {
      where.replyMode = query.replyMode;
    }

    if (query.status !== undefined) {
      where.status = query.status;
    }

    return where;
  }

  private includeRelations() {
    return {
      model: true,
      prompt: true,
      knowledgeLinks: {
        where: { isDeleted: false },
        orderBy: { sortOrder: 'asc' },
        include: { base: true }
      }
    } satisfies Prisma.BotInclude;
  }

  private async findActiveById(id: bigint, tenantId?: bigint) {
    const bot = await this.prisma.bot.findFirst({
      where: {
        id,
        ...(tenantId ? { tenantId } : {}),
        isDeleted: false
      },
      include: this.includeRelations()
    });

    if (!bot) {
      throw new NotFoundException('机器人不存在');
    }

    return bot;
  }

  private async validateModelId(value: string | null | undefined, tenantId: bigint) {
    const modelId = this.parseOptionalId(value);
    if (!modelId) {
      return null;
    }

    const model = await this.prisma.modelConfig.findFirst({
      where: {
        id: modelId,
        tenantId,
        isDeleted: false
      }
    });

    if (!model) {
      throw new BadRequestException('绑定模型不存在');
    }

    return modelId;
  }

  private async validatePromptId(value: string | null | undefined, tenantId: bigint) {
    const promptId = this.parseOptionalId(value);
    if (!promptId) {
      return null;
    }

    const prompt = await this.prisma.prompt.findFirst({
      where: {
        id: promptId,
        tenantId,
        isDeleted: false
      }
    });

    if (!prompt) {
      throw new BadRequestException('绑定提示词不存在');
    }

    return promptId;
  }

  private async validateKnowledgeBaseIds(values: string[], tenantId: bigint) {
    const ids = [...new Set(values.filter(Boolean))].map((value) => this.parseId(value));
    if (ids.length === 0) {
      return [];
    }
    await this.tenantAccess.assertFeature(tenantId, 'knowledgeBase');

    const count = await this.prisma.knowledgeBase.count({
      where: {
        id: { in: ids },
        tenantId,
        isDeleted: false
      }
    });

    if (count !== ids.length) {
      throw new BadRequestException('绑定知识库不存在');
    }

    return ids;
  }

  private async replaceKnowledgeLinks(
    tx: Prisma.TransactionClient,
    botId: bigint,
    tenantId: bigint,
    knowledgeBaseIds: bigint[]
  ) {
    await tx.botKnowledge.deleteMany({
      where: { botId }
    });

    if (knowledgeBaseIds.length === 0) {
      return;
    }

    await tx.botKnowledge.createMany({
      data: knowledgeBaseIds.map((baseId, index) => ({
        botId,
        tenantId,
        baseId,
        sortOrder: index,
        status: 1
      }))
    });
  }

  private parseId(idText: string) {
    if (!/^\d+$/.test(idText)) {
      throw new BadRequestException('ID 格式不正确');
    }

    return BigInt(idText);
  }

  private parseOptionalId(value: string | null | undefined) {
    if (value === null || value === undefined || value === '') {
      return null;
    }

    return this.parseId(String(value));
  }

  private assertBotCanEnable(bot: BotWithRelations) {
    if (!bot.model || bot.model.isDeleted || bot.model.status !== 1 || !bot.model.apiKeyCipher) {
      throw new BadRequestException('启用机器人前必须绑定可用模型配置');
    }
  }

  private toSafeBot(bot: BotWithRelations) {
    const knowledgeBases = bot.knowledgeLinks
      .filter((item) => !item.base.isDeleted)
      .map((item) => ({
        id: item.base.id.toString(),
        baseName: item.base.baseName,
        status: item.base.status
      }));

    return {
      id: bot.id.toString(),
      tenantId: bot.tenantId.toString(),
      botName: bot.botName,
      description: bot.description,
      welcomeMessage: bot.welcomeMessage,
      defaultReply: bot.defaultReply,
      manualContact: bot.manualContact,
      fallbackReply: bot.fallbackReply,
      modelId: bot.modelId?.toString() || '',
      modelName: bot.model && !bot.model.isDeleted ? bot.model.configName : '',
      promptId: bot.promptId?.toString() || '',
      promptName: bot.prompt && !bot.prompt.isDeleted ? bot.prompt.promptName : '',
      knowledgeBaseIds: knowledgeBases.map((item) => item.id),
      knowledgeBases,
      replyMode: bot.replyMode,
      unknownAnswerMode: bot.unknownAnswerMode,
      isAiEnabled: bot.isAiEnabled,
      status: bot.status,
      createdAt: bot.createdAt,
      updatedAt: bot.updatedAt,
      remark: bot.remark
    };
  }
}
