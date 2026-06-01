import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TenantAccessService } from '../common/services/tenant-access.service';
import { TenantContextService } from '../common/services/tenant-context.service';
import { JwtPayload } from '../common/types/jwt-payload.type';
import { CryptoService } from '../common/utils/crypto.service';
import { PrismaService } from '../database/prisma.service';
import { FaqRetrievalHit, FaqRetrievalService } from '../retrieval/faq-retrieval.service';
import { FaqSearchDto } from './dto/faq-search.dto';
import { ChatReplyDto } from './dto/reply.dto';

const BUSINESS_UNKNOWN_SIGNAL = '__BUSINESS_UNKNOWN__';
const DEFAULT_FALLBACK_REPLY = '抱歉，当前暂时无法回答，请联系人工客服。';
const UNKNOWN_ANSWER_AI_ALLOWED = 'ai_allowed';

type FallbackType = 'none' | 'technical_error' | 'business_unknown';

type BotRuntimeConfig = Prisma.BotGetPayload<{
  include: {
    model: true;
    prompt: true;
    knowledgeLinks: {
      where: { isDeleted: false; status: 1 };
      orderBy: { sortOrder: 'asc' };
      include: { base: true };
    };
  };
}>;

type RuntimeFaqHit = FaqRetrievalHit;

type TokenUsage = {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
};

type OpenAIChatCompletionResponse = {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
};

type OpenAIChatCompletionStreamChunk = {
  choices?: Array<{
    delta?: {
      content?: string | null;
    };
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
};

type ChatStreamHandlers = {
  onDelta: (text: string) => void | Promise<void>;
  signal?: AbortSignal;
};

@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cryptoService: CryptoService,
    private readonly faqRetrievalService: FaqRetrievalService,
    private readonly tenantContext: TenantContextService,
    private readonly tenantAccess: TenantAccessService
  ) {}

  async reply(dto: ChatReplyDto, user?: JwtPayload) {
    const startedAt = Date.now();
    const currentTenantId = user ? this.tenantContext.resolveTenantScope(user) : undefined;
    const bot = await this.findRunnableBot(this.parseId(dto.botId), currentTenantId);
    await this.tenantAccess.assertRateLimit(bot.tenantId);
    const channelId = await this.resolveChannelId(dto.channelId, bot.tenantId);
    const hitFaqs = bot.replyMode === 'faq_chat' ? await this.searchFaqs(bot, dto.message, 5) : [];

    if (bot.replyMode !== 'faq_chat') {
      return this.saveAndBuildReply({
        dto,
        bot,
        channelId,
        hitFaqs,
        reply: this.buildFallbackReply(bot),
        isSuccess: false,
        isFallback: true,
        fallbackType: 'technical_error',
        isNeedHuman: true,
        errorMessage: 'V1 仅支持 faq_chat 回复模式',
        latencyMs: this.elapsed(startedAt)
      });
    }

    if (!bot.isAiEnabled) {
      return this.saveAndBuildReply({
        dto,
        bot,
        channelId,
        hitFaqs,
        reply: bot.defaultReply || this.buildFallbackReply(bot),
        isSuccess: true,
        isFallback: false,
        fallbackType: 'none',
        isNeedHuman: false,
        errorMessage: '',
        latencyMs: this.elapsed(startedAt)
      });
    }

    const allowUnknownAiAnswer = bot.unknownAnswerMode === UNKNOWN_ANSWER_AI_ALLOWED;
    if (hitFaqs.length === 0 && !allowUnknownAiAnswer) {
      return this.saveAndBuildReply({
        dto,
        bot,
        channelId,
        hitFaqs,
        reply: this.buildFallbackReply(bot),
        isSuccess: true,
        isFallback: true,
        fallbackType: 'business_unknown',
        isNeedHuman: true,
        errorMessage: 'FAQ 未命中，已按知识不足策略转人工',
        latencyMs: this.elapsed(startedAt)
      });
    }

    const configError = this.validateRuntimeConfig(bot);
    if (configError) {
      return this.saveAndBuildReply({
        dto,
        bot,
        channelId,
        hitFaqs,
        reply: this.buildFallbackReply(bot),
        isSuccess: false,
        isFallback: true,
        fallbackType: 'technical_error',
        isNeedHuman: true,
        errorMessage: configError,
        latencyMs: this.elapsed(startedAt)
      });
    }

    try {
      const model = bot.model!;
      const prompt = bot.prompt!;
      const completion = await this.callOpenAICompatible({
        model,
        systemPrompt: this.buildSystemPrompt(prompt, hitFaqs, { allowUnknownAiAnswer }),
        userMessage: dto.message
      });
      const replyText = completion.reply.trim();

      if (!replyText) {
        return this.saveAndBuildReply({
          dto,
          bot,
          channelId,
          hitFaqs,
          reply: this.buildFallbackReply(bot),
          isSuccess: hitFaqs.length === 0,
          isFallback: true,
          fallbackType: hitFaqs.length === 0 ? 'business_unknown' : 'technical_error',
          isNeedHuman: true,
          errorMessage: hitFaqs.length === 0 ? 'FAQ 未命中且模型返回空回复' : '模型返回空回复',
          latencyMs: this.elapsed(startedAt),
          tokenUsage: completion.tokenUsage
        });
      }

      if (this.isBusinessUnknownReply(replyText, { allowNaturalLanguageMatch: !allowUnknownAiAnswer })) {
        return this.saveAndBuildReply({
          dto,
          bot,
          channelId,
          hitFaqs,
          reply: this.buildFallbackReply(bot),
          isSuccess: true,
          isFallback: true,
          fallbackType: 'business_unknown',
          isNeedHuman: true,
          errorMessage:
            hitFaqs.length === 0 ? 'FAQ 未命中且模型无法基于知识库回答' : '模型无法基于 FAQ 回答',
          latencyMs: this.elapsed(startedAt),
          tokenUsage: completion.tokenUsage
        });
      }

      return this.saveAndBuildReply({
        dto,
        bot,
        channelId,
        hitFaqs,
        reply: replyText,
        isSuccess: true,
        isFallback: false,
        fallbackType: 'none',
        isNeedHuman: false,
        errorMessage: '',
        latencyMs: this.elapsed(startedAt),
        tokenUsage: completion.tokenUsage
      });
    } catch (error) {
      return this.saveStreamedReplyResult({
        dto,
        bot,
        channelId,
        hitFaqs,
        reply: this.buildFallbackReply(bot),
        isSuccess: false,
        isFallback: true,
        fallbackType: 'technical_error',
        isNeedHuman: true,
        errorMessage: this.sanitizeError(error),
        latencyMs: this.elapsed(startedAt)
      });
    }
  }

  async streamReply(dto: ChatReplyDto, handlers: ChatStreamHandlers, user?: JwtPayload) {
    const startedAt = Date.now();
    const currentTenantId = user ? this.tenantContext.resolveTenantScope(user) : undefined;
    const bot = await this.findRunnableBot(this.parseId(dto.botId), currentTenantId);
    await this.tenantAccess.assertRateLimit(bot.tenantId);
    const channelId = await this.resolveChannelId(dto.channelId, bot.tenantId);
    const hitFaqs = bot.replyMode === 'faq_chat' ? await this.searchFaqs(bot, dto.message, 5) : [];

    if (bot.replyMode !== 'faq_chat') {
      return this.saveBuildAndStreamReply(
        {
          dto,
          bot,
          channelId,
          hitFaqs,
          reply: this.buildFallbackReply(bot),
          isSuccess: false,
          isFallback: true,
          fallbackType: 'technical_error',
          isNeedHuman: true,
          errorMessage: 'V1 仅支持 faq_chat 回复模式',
          latencyMs: this.elapsed(startedAt)
        },
        handlers
      );
    }

    if (!bot.isAiEnabled) {
      return this.saveBuildAndStreamReply(
        {
          dto,
          bot,
          channelId,
          hitFaqs,
          reply: bot.defaultReply || this.buildFallbackReply(bot),
          isSuccess: true,
          isFallback: false,
          fallbackType: 'none',
          isNeedHuman: false,
          errorMessage: '',
          latencyMs: this.elapsed(startedAt)
        },
        handlers
      );
    }

    const allowUnknownAiAnswer = bot.unknownAnswerMode === UNKNOWN_ANSWER_AI_ALLOWED;
    if (hitFaqs.length === 0 && !allowUnknownAiAnswer) {
      return this.saveBuildAndStreamReply(
        {
          dto,
          bot,
          channelId,
          hitFaqs,
          reply: this.buildFallbackReply(bot),
          isSuccess: true,
          isFallback: true,
          fallbackType: 'business_unknown',
          isNeedHuman: true,
          errorMessage: 'FAQ 未命中，已按知识不足策略转人工',
          latencyMs: this.elapsed(startedAt)
        },
        handlers
      );
    }

    const configError = this.validateRuntimeConfig(bot);
    if (configError) {
      return this.saveBuildAndStreamReply(
        {
          dto,
          bot,
          channelId,
          hitFaqs,
          reply: this.buildFallbackReply(bot),
          isSuccess: false,
          isFallback: true,
          fallbackType: 'technical_error',
          isNeedHuman: true,
          errorMessage: configError,
          latencyMs: this.elapsed(startedAt)
        },
        handlers
      );
    }

    try {
      const model = bot.model!;
      const prompt = bot.prompt!;
      const streamGuard = this.createBusinessUnknownStreamGuard(handlers.onDelta);
      const completion = await this.callOpenAICompatibleStream({
        model,
        systemPrompt: this.buildSystemPrompt(prompt, hitFaqs, { allowUnknownAiAnswer }),
        userMessage: dto.message,
        signal: handlers.signal,
        onDelta: (text) => streamGuard.push(text)
      });
      await streamGuard.flush();
      const replyText = completion.reply.trim();

      if (!replyText) {
        return this.saveBuildAndStreamReply(
          {
            dto,
            bot,
            channelId,
            hitFaqs,
            reply: this.buildFallbackReply(bot),
            isSuccess: hitFaqs.length === 0,
            isFallback: true,
            fallbackType: hitFaqs.length === 0 ? 'business_unknown' : 'technical_error',
            isNeedHuman: true,
            errorMessage: hitFaqs.length === 0 ? 'FAQ 未命中且模型返回空回复' : '模型返回空回复',
            latencyMs: this.elapsed(startedAt),
            tokenUsage: completion.tokenUsage
          },
          handlers
        );
      }

      if (this.isBusinessUnknownReply(replyText, { allowNaturalLanguageMatch: false })) {
        return this.saveBuildAndStreamReply(
          {
            dto,
            bot,
            channelId,
            hitFaqs,
            reply: this.buildFallbackReply(bot),
            isSuccess: true,
            isFallback: true,
            fallbackType: 'business_unknown',
            isNeedHuman: true,
            errorMessage:
              hitFaqs.length === 0 ? 'FAQ 未命中且模型无法基于知识库回答' : '模型无法基于 FAQ 回答',
            latencyMs: this.elapsed(startedAt),
            tokenUsage: completion.tokenUsage
          },
          handlers
        );
      }

      return this.saveStreamedReplyResult({
        dto,
        bot,
        channelId,
        hitFaqs,
        reply: replyText,
        isSuccess: true,
        isFallback: false,
        fallbackType: 'none',
        isNeedHuman: false,
        errorMessage: '',
        latencyMs: this.elapsed(startedAt),
        tokenUsage: completion.tokenUsage
      });
    } catch (error) {
      if (handlers.signal?.aborted) {
        throw error;
      }

      return this.saveBuildAndStreamReply(
        {
          dto,
          bot,
          channelId,
          hitFaqs,
          reply: this.buildFallbackReply(bot),
          isSuccess: false,
          isFallback: true,
          fallbackType: 'technical_error',
          isNeedHuman: true,
          errorMessage: this.sanitizeError(error),
          latencyMs: this.elapsed(startedAt)
        },
        handlers
      );
    }
  }

  async faqSearch(dto: FaqSearchDto, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    if (tenantId) {
      await this.tenantAccess.assertFeature(tenantId, 'knowledgeBase');
    }
    const bot = await this.findRunnableBot(this.parseId(dto.botId), tenantId);
    const items = await this.searchFaqs(bot, dto.keyword, dto.topK || 5);

    return {
      items: items.map((item) => this.toSafeFaqHit(item)),
      total: items.length
    };
  }

  private async findRunnableBot(id: bigint, tenantId?: bigint) {
    const bot = await this.prisma.bot.findFirst({
      where: {
        id,
        ...(tenantId ? { tenantId } : {}),
        isDeleted: false,
        status: 1
      },
      include: this.includeRuntimeRelations()
    });

    if (!bot) {
      throw new NotFoundException('机器人不存在或未启用');
    }

    return bot;
  }

  private includeRuntimeRelations() {
    return {
      model: true,
      prompt: true,
      knowledgeLinks: {
        where: {
          isDeleted: false,
          status: 1
        },
        orderBy: {
          sortOrder: 'asc'
        },
        include: {
          base: true
        }
      }
    } satisfies Prisma.BotInclude;
  }

  private async searchFaqs(bot: BotRuntimeConfig, keyword: string, take: number) {
    const searchText = keyword.trim();
    if (!searchText) {
      return [];
    }
    const access = await this.tenantAccess.getTenantAccess(bot.tenantId);
    if (!access.plan.features.knowledgeBase) {
      return [];
    }

    const baseIds = bot.knowledgeLinks
      .filter((item) => item.status === 1 && item.base.status === 1 && !item.base.isDeleted)
      .map((item) => item.baseId);
    if (baseIds.length === 0) {
      return [];
    }

    return this.faqRetrievalService.searchByBaseIds({
      tenantId: bot.tenantId,
      baseIds,
      query: searchText,
      topK: take
    });
  }

  private buildSystemPrompt(
    prompt: NonNullable<BotRuntimeConfig['prompt']>,
    hitFaqs: RuntimeFaqHit[],
    options: { allowUnknownAiAnswer: boolean }
  ) {
    const sections = [
      this.section('系统提示词', prompt.systemPrompt),
      this.section('回复风格', prompt.replyStyle),
      this.section('禁止规则', prompt.forbiddenRule),
      this.section('兜底规则', prompt.fallbackRule),
      this.section('命中的 FAQ 上下文', this.buildFaqContext(hitFaqs)),
      this.section(
        '知识不足处理',
        options.allowUnknownAiAnswer
          ? '如果 FAQ 上下文不足以回答用户问题，可以基于通用知识谨慎回答；涉及价格、库存、订单、售后政策、承诺类内容时，不要编造具体业务信息。'
          : `如果 FAQ 上下文不足以回答用户问题，请只回复 ${BUSINESS_UNKNOWN_SIGNAL}，不要编造答案。`
      )
    ];

    return sections.filter(Boolean).join('\n\n');
  }

  private buildFaqContext(hitFaqs: RuntimeFaqHit[]) {
    if (hitFaqs.length === 0) {
      return '未命中相关 FAQ。';
    }

    return hitFaqs
      .map((faq, index) =>
        [
          `FAQ ${index + 1}`,
          `问题：${faq.question}`,
          `答案：${faq.answer}`,
          faq.keywordText ? `关键词：${faq.keywordText}` : ''
        ]
          .filter(Boolean)
          .join('\n')
      )
      .join('\n\n');
  }

  private section(title: string, content: string) {
    const text = content.trim();
    return text ? `【${title}】\n${text}` : '';
  }

  private async callOpenAICompatible(params: {
    model: NonNullable<BotRuntimeConfig['model']>;
    systemPrompt: string;
    userMessage: string;
  }) {
    const apiKey = this.cryptoService.decrypt(params.model.apiKeyCipher);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), params.model.timeoutMs);

    try {
      const response = await fetch(this.buildChatCompletionsUrl(params.model.baseUrl), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: params.model.modelName,
          messages: [
            {
              role: 'system',
              content: params.systemPrompt
            },
            {
              role: 'user',
              content: params.userMessage
            }
          ],
          temperature: params.model.temperature.toNumber(),
          max_tokens: params.model.maxTokens
        }),
        signal: controller.signal
      });

      const responseText = await response.text();
      if (!response.ok) {
        throw new Error(this.buildProviderError(response.status, responseText));
      }

      const data = this.parseOpenAIResponse(responseText);
      return {
        reply: data.choices?.[0]?.message?.content || '',
        tokenUsage: {
          promptTokens: data.usage?.prompt_tokens || 0,
          completionTokens: data.usage?.completion_tokens || 0,
          totalTokens: data.usage?.total_tokens || 0
        }
      };
    } finally {
      clearTimeout(timer);
    }
  }

  private async callOpenAICompatibleStream(params: {
    model: NonNullable<BotRuntimeConfig['model']>;
    systemPrompt: string;
    userMessage: string;
    signal?: AbortSignal;
    onDelta: (text: string) => void | Promise<void>;
  }) {
    const apiKey = this.cryptoService.decrypt(params.model.apiKeyCipher);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), params.model.timeoutMs);
    const abortFromParent = () => controller.abort();

    if (params.signal?.aborted) {
      controller.abort();
    } else {
      params.signal?.addEventListener('abort', abortFromParent, { once: true });
    }

    try {
      const response = await fetch(this.buildChatCompletionsUrl(params.model.baseUrl), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          Accept: 'text/event-stream'
        },
        body: JSON.stringify({
          model: params.model.modelName,
          messages: [
            {
              role: 'system',
              content: params.systemPrompt
            },
            {
              role: 'user',
              content: params.userMessage
            }
          ],
          temperature: params.model.temperature.toNumber(),
          max_tokens: params.model.maxTokens,
          stream: true
        }),
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error(this.buildProviderError(response.status, await response.text()));
      }

      if (!response.body) {
        throw new Error('模型接口未返回流式响应');
      }

      return this.readOpenAIStream(response.body, params.onDelta);
    } finally {
      clearTimeout(timer);
      params.signal?.removeEventListener('abort', abortFromParent);
    }
  }

  private async readOpenAIStream(
    stream: ReadableStream<Uint8Array>,
    onDelta: (text: string) => void | Promise<void>
  ) {
    const reader = stream.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let reply = '';
    let tokenUsage = this.emptyTokenUsage();
    let isDone = false;

    try {
      while (!isDone) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || '';

        for (const line of lines) {
          const text = line.trim();
          if (!text.startsWith('data:')) {
            continue;
          }

          const dataText = text.replace(/^data:\s*/, '');
          if (dataText === '[DONE]') {
            isDone = true;
            break;
          }

          const chunk = this.parseOpenAIStreamChunk(dataText);
          const delta = chunk.choices?.[0]?.delta?.content || '';
          if (delta) {
            reply += delta;
            await onDelta(delta);
          }
          if (chunk.usage) {
            tokenUsage = {
              promptTokens: chunk.usage.prompt_tokens || 0,
              completionTokens: chunk.usage.completion_tokens || 0,
              totalTokens: chunk.usage.total_tokens || 0
            };
          }
        }
      }
    } finally {
      reader.releaseLock();
    }

    return {
      reply,
      tokenUsage
    };
  }

  private parseOpenAIStreamChunk(dataText: string): OpenAIChatCompletionStreamChunk {
    try {
      return JSON.parse(dataText) as OpenAIChatCompletionStreamChunk;
    } catch {
      return {};
    }
  }

  private parseOpenAIResponse(responseText: string): OpenAIChatCompletionResponse {
    try {
      return JSON.parse(responseText) as OpenAIChatCompletionResponse;
    } catch {
      throw new Error('模型接口返回非 JSON 响应');
    }
  }

  private buildChatCompletionsUrl(baseUrl: string) {
    const url = baseUrl.trim().replace(/\/+$/, '');
    if (!url) {
      throw new Error('模型 Base URL 为空');
    }
    if (url.endsWith('/chat/completions')) {
      return url;
    }
    if (url.endsWith('/v1')) {
      return `${url}/chat/completions`;
    }

    return `${url}/v1/chat/completions`;
  }

  private buildProviderError(status: number, responseText: string) {
    const message = responseText.trim().slice(0, 300);
    return message ? `模型接口调用失败：HTTP ${status}，${message}` : `模型接口调用失败：HTTP ${status}`;
  }

  private validateRuntimeConfig(bot: BotRuntimeConfig) {
    if (!bot.model || bot.model.isDeleted || bot.model.status !== 1) {
      return '机器人未绑定可用模型配置';
    }
    if (bot.model.providerType !== 'openai_compatible') {
      return 'V1 仅支持 OpenAI Compatible 模型配置';
    }
    if (!bot.model.apiKeyCipher) {
      return '模型配置缺少 API Key';
    }
    if (!bot.prompt || bot.prompt.isDeleted || bot.prompt.status !== 1) {
      return '机器人未绑定可用提示词';
    }

    return '';
  }

  private async resolveChannelId(value: string | null | undefined, tenantId: bigint) {
    const channelId = this.parseOptionalId(value);
    if (!channelId) {
      return null;
    }

    const channel = await this.prisma.channel.findFirst({
      where: {
        id: channelId,
        tenantId,
        isDeleted: false
      }
    });
    if (!channel) {
      throw new BadRequestException('渠道不存在');
    }

    return channelId;
  }

  private async saveAndBuildReply(params: {
    dto: ChatReplyDto;
    bot: BotRuntimeConfig;
    channelId: bigint | null;
    hitFaqs: RuntimeFaqHit[];
    reply: string;
    isSuccess: boolean;
    isFallback: boolean;
    fallbackType: FallbackType;
    isNeedHuman: boolean;
    errorMessage: string;
    latencyMs: number;
    tokenUsage?: TokenUsage;
  }) {
    const tokenUsage = params.tokenUsage || this.emptyTokenUsage();
    const record = await this.withUniqueRetry(() =>
      this.prisma.$transaction(async (tx) => {
        const conversationId = await this.resolveConversationId(tx, {
          channelId: params.channelId,
          tenantId: params.bot.tenantId,
          botId: params.bot.id,
          externalUserId: params.dto.externalUserId || ''
        });

        const record = await tx.chatRecord.create({
          data: {
            tenantId: params.bot.tenantId,
            conversationId,
            channelId: params.channelId,
            botId: params.bot.id,
            modelId: params.bot.modelId,
            promptId: params.bot.promptId,
            hitFaqId: params.hitFaqs[0]?.id || null,
            externalUserId: params.dto.externalUserId || '',
            externalMessageId: params.dto.externalMessageId || '',
            userQuestion: params.dto.message,
            aiReply: params.reply,
            hitFaqIds: params.hitFaqs.map((item) => item.id.toString()),
            hitFaqText: this.buildHitFaqText(params.hitFaqs),
            replyMode: params.bot.replyMode,
            isSuccess: params.isSuccess,
            isFallback: params.isFallback,
            fallbackType: params.fallbackType,
            isNeedHuman: params.isNeedHuman,
            errorMessage: params.errorMessage,
            latencyMs: params.latencyMs,
            promptTokens: tokenUsage.promptTokens,
            completionTokens: tokenUsage.completionTokens,
            totalTokens: tokenUsage.totalTokens
          }
        });
        await this.tenantAccess.incrementMonthlyUsage(tx, params.bot.tenantId, {
          isSuccess: params.isSuccess,
          isFallback: params.isFallback,
          promptTokens: tokenUsage.promptTokens,
          completionTokens: tokenUsage.completionTokens,
          totalTokens: tokenUsage.totalTokens
        });

        return record;
      })
    );

    return {
      reply: params.reply,
      replyMode: params.bot.replyMode,
      hitFaqs: params.hitFaqs.map((item) => this.toSafeFaqHit(item)),
      fallbackType: params.fallbackType,
      isFallback: params.isFallback,
      needHuman: params.isNeedHuman,
      errorMessage: params.errorMessage,
      latencyMs: params.latencyMs,
      tokenUsage,
      recordId: record.id.toString(),
      recordPersisted: true
    };
  }

  private async saveBuildAndStreamReply(
    params: {
      dto: ChatReplyDto;
      bot: BotRuntimeConfig;
      channelId: bigint | null;
      hitFaqs: RuntimeFaqHit[];
      reply: string;
      isSuccess: boolean;
      isFallback: boolean;
      fallbackType: FallbackType;
      isNeedHuman: boolean;
      errorMessage: string;
      latencyMs: number;
      tokenUsage?: TokenUsage;
    },
    handlers: ChatStreamHandlers
  ) {
    const result = await this.saveAndBuildReply(params);
    await this.emitReplyText(result.reply, handlers);
    return result;
  }

  private async saveStreamedReplyResult(params: {
    dto: ChatReplyDto;
    bot: BotRuntimeConfig;
    channelId: bigint | null;
    hitFaqs: RuntimeFaqHit[];
    reply: string;
    isSuccess: boolean;
    isFallback: boolean;
    fallbackType: FallbackType;
    isNeedHuman: boolean;
    errorMessage: string;
    latencyMs: number;
    tokenUsage?: TokenUsage;
  }) {
    try {
      return await this.saveAndBuildReply(params);
    } catch (error) {
      console.error('[ChatService] Failed to persist streamed reply:', this.sanitizeError(error));
      const tokenUsage = params.tokenUsage || this.emptyTokenUsage();

      return {
        reply: params.reply,
        replyMode: params.bot.replyMode,
        hitFaqs: params.hitFaqs.map((item) => this.toSafeFaqHit(item)),
        fallbackType: params.fallbackType,
        isFallback: params.isFallback,
        needHuman: params.isNeedHuman,
        errorMessage: '回复已生成，但回复记录保存失败',
        latencyMs: params.latencyMs,
        tokenUsage,
        recordId: '',
        recordPersisted: false
      };
    }
  }

  private async emitReplyText(reply: string, handlers: ChatStreamHandlers) {
    for (const chunk of this.chunkReplyText(reply)) {
      if (handlers.signal?.aborted) {
        return;
      }
      await handlers.onDelta(chunk);
    }
  }

  private chunkReplyText(text: string) {
    const chunks: string[] = [];
    for (let index = 0; index < text.length; index += 4) {
      chunks.push(text.slice(index, index + 4));
    }

    return chunks;
  }

  private createBusinessUnknownStreamGuard(onDelta: (text: string) => void | Promise<void>) {
    let pending = '';
    let released = false;

    return {
      push: async (text: string) => {
        if (!text) {
          return;
        }

        if (released) {
          await onDelta(text);
          return;
        }

        pending += text;
        if (BUSINESS_UNKNOWN_SIGNAL.startsWith(pending) || pending.startsWith(BUSINESS_UNKNOWN_SIGNAL)) {
          return;
        }

        released = true;
        const textToEmit = pending;
        pending = '';
        await onDelta(textToEmit);
      },
      flush: async () => {
        if (!released && pending && !pending.includes(BUSINESS_UNKNOWN_SIGNAL)) {
          await onDelta(pending);
        }
        pending = '';
      }
    };
  }

  private async resolveConversationId(
    tx: Prisma.TransactionClient,
    params: {
      channelId: bigint | null;
      tenantId: bigint;
      botId: bigint;
      externalUserId: string;
    }
  ) {
    if (!params.channelId || !params.externalUserId) {
      return null;
    }

    const now = new Date();
    const channelUser = await this.findOrCreateChannelUser(tx, {
      channelId: params.channelId,
      tenantId: params.tenantId,
      externalUserId: params.externalUserId,
      lastMessageAt: now
    });

    const conversation = await this.findOrCreateConversation(tx, {
      channelId: params.channelId,
      tenantId: params.tenantId,
      botId: params.botId,
      channelUserId: channelUser.id,
      externalUserId: params.externalUserId,
      lastMessageAt: now
    });

    return conversation.id;
  }

  private async findOrCreateChannelUser(
    tx: Prisma.TransactionClient,
    params: {
      channelId: bigint;
      tenantId: bigint;
      externalUserId: string;
      lastMessageAt: Date;
    }
  ) {
    const existing = await tx.channelUser.findFirst({
      where: {
        channelId: params.channelId,
        tenantId: params.tenantId,
        externalUserId: params.externalUserId
      },
      orderBy: [{ isDeleted: 'asc' }, { updatedAt: 'desc' }, { id: 'desc' }]
    });

    if (existing) {
      return tx.channelUser.update({
        where: { id: existing.id },
        data: {
          lastMessageAt: params.lastMessageAt,
          status: 1,
          isDeleted: false
        }
      });
    }

    return tx.channelUser.create({
      data: {
        channelId: params.channelId,
        tenantId: params.tenantId,
        externalUserId: params.externalUserId,
        lastMessageAt: params.lastMessageAt,
        status: 1
      }
    });
  }

  private async findOrCreateConversation(
    tx: Prisma.TransactionClient,
    params: {
      channelId: bigint;
      tenantId: bigint;
      botId: bigint;
      channelUserId: bigint;
      externalUserId: string;
      lastMessageAt: Date;
    }
  ) {
    const existing = await tx.conversation.findFirst({
      where: {
        channelId: params.channelId,
        tenantId: params.tenantId,
        externalUserId: params.externalUserId
      },
      orderBy: [{ isDeleted: 'asc' }, { updatedAt: 'desc' }, { id: 'desc' }]
    });

    if (existing) {
      return tx.conversation.update({
        where: { id: existing.id },
        data: {
          botId: params.botId,
          channelUserId: params.channelUserId,
          lastMessageAt: params.lastMessageAt,
          messageCount: { increment: 1 },
          status: 1,
          isDeleted: false
        }
      });
    }

    return tx.conversation.create({
      data: {
        channelId: params.channelId,
        tenantId: params.tenantId,
        botId: params.botId,
        channelUserId: params.channelUserId,
        externalUserId: params.externalUserId,
        lastMessageAt: params.lastMessageAt,
        messageCount: 1,
        status: 1
      }
    });
  }

  private async withUniqueRetry<T>(operation: () => Promise<T>) {
    try {
      return await operation();
    } catch (error) {
      if (!this.isUniqueConstraintError(error)) {
        throw error;
      }

      return operation();
    }
  }

  private isUniqueConstraintError(error: unknown) {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
  }

  private buildHitFaqText(hitFaqs: RuntimeFaqHit[]) {
    return hitFaqs
      .map((faq, index) =>
        [
          `FAQ ${index + 1}`,
          `Q: ${faq.question}`,
          `A: ${faq.answer}`,
          `score: ${faq.finalScore.toFixed(3)} (${faq.matchedBy})`
        ].join('\n')
      )
      .join('\n\n');
  }

  private buildFallbackReply(bot: BotRuntimeConfig) {
    return bot.fallbackReply || bot.defaultReply || DEFAULT_FALLBACK_REPLY;
  }

  private isBusinessUnknownReply(
    reply: string,
    options: { allowNaturalLanguageMatch: boolean } = { allowNaturalLanguageMatch: true }
  ) {
    const normalized = reply.trim();
    if (normalized.includes(BUSINESS_UNKNOWN_SIGNAL)) {
      return true;
    }
    if (!options.allowNaturalLanguageMatch) {
      return false;
    }

    return ['无法回答', '不能回答', '无法确定', '没有相关信息', '未找到相关', '建议联系人工'].some(
      (item) => normalized.includes(item)
    );
  }

  private emptyTokenUsage(): TokenUsage {
    return {
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0
    };
  }

  private sanitizeError(error: unknown) {
    const message = error instanceof Error ? error.message : '模型调用失败';
    return message.replace(/Bearer\s+[^\s]+/gi, 'Bearer ***').slice(0, 500);
  }

  private elapsed(startedAt: number) {
    return Date.now() - startedAt;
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

  private toSafeFaqHit(faq: RuntimeFaqHit) {
    return {
      id: faq.id.toString(),
      baseId: faq.baseId.toString(),
      question: faq.question,
      answer: faq.answer,
      keywordText: faq.keywordText,
      sortOrder: faq.sortOrder,
      keywordScore: Number(faq.keywordScore.toFixed(3)),
      vectorScore: Number(faq.vectorScore.toFixed(3)),
      finalScore: Number(faq.finalScore.toFixed(3)),
      matchedBy: faq.matchedBy
    };
  }
}
