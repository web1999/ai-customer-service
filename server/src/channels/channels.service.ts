import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TenantAccessService } from '../common/services/tenant-access.service';
import { TenantContextService } from '../common/services/tenant-context.service';
import { JwtPayload } from '../common/types/jwt-payload.type';
import { createHash } from 'crypto';
import { CryptoService } from '../common/utils/crypto.service';
import { PrismaService } from '../database/prisma.service';
import { CreateChannelDto } from './dto/create-channel.dto';
import { QueryChannelDto } from './dto/query-channel.dto';
import { UpdateChannelDto } from './dto/update-channel.dto';

type ChannelWithBot = Prisma.ChannelGetPayload<{
  include: { bot: true; tenant: true };
}>;

export type WechatCallbackChannel = {
  id: bigint;
  tenantId: bigint;
  botId: bigint | null;
  appId: string;
  appSecretCipher: string;
};

type WechatAccessToken = {
  token: string;
  expiresAt: number;
};

type WechatAccessTokenResponse = {
  access_token?: string;
  expires_in?: number;
  errcode?: number;
  errmsg?: string;
};

type WechatApiResponse = {
  errcode?: number;
  errmsg?: string;
};

@Injectable()
export class ChannelsService {
  private readonly wechatAccessTokens = new Map<string, WechatAccessToken>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly cryptoService: CryptoService,
    private readonly tenantContext: TenantContextService,
    private readonly tenantAccess: TenantAccessService
  ) {}

  async list(query: QueryChannelDto, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user, query.tenantId);
    const page = query.page || 1;
    const pageSize = query.pageSize || 20;
    const where = this.buildWhere(query, tenantId);

    const [items, total] = await this.prisma.$transaction([
      this.prisma.channel.findMany({
        where,
        include: { bot: true, tenant: true },
        orderBy: [{ createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      this.prisma.channel.count({ where })
    ]);

    return {
      items: items.map((item) => this.toSafeChannel(item)),
      total,
      page,
      pageSize
    };
  }

  async detail(idText: string, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    const channel = await this.findActiveById(this.parseId(idText), tenantId);
    return this.toSafeChannel(channel);
  }

  async create(dto: CreateChannelDto, user?: JwtPayload) {
    const tenantId = this.tenantContext.requireTenantForWrite(user, dto.tenantId);
    await this.tenantAccess.assertChannelTypeAllowed(tenantId, dto.channelType);
    const currentCount = await this.prisma.channel.count({
      where: { tenantId, isDeleted: false }
    });
    await this.tenantAccess.assertLimit(tenantId, 'maxChannels', currentCount, '渠道');
    const botId = await this.validateBotId(dto.botId, tenantId);

    try {
      const channel = await this.prisma.channel.create({
        data: {
          tenantId,
          channelName: dto.channelName,
          channelKey: dto.channelKey,
          channelType: dto.channelType,
          appId: dto.appId || '',
          appSecretCipher: dto.appSecret ? this.cryptoService.encrypt(dto.appSecret) : '',
          tokenCipher: dto.token ? this.cryptoService.encrypt(dto.token) : '',
          aesKeyCipher: dto.encodingAesKey ? this.cryptoService.encrypt(dto.encodingAesKey) : '',
          botId,
          callbackUrl: dto.callbackUrl || this.buildDefaultCallbackUrl(dto.channelType, dto.channelKey),
          allowedOrigins: this.normalizeAllowedOrigins(dto.allowedOrigins),
          widgetTitle: dto.widgetTitle || '',
          widgetPrimaryColor: dto.widgetPrimaryColor || '',
          widgetWelcomeMessage: dto.widgetWelcomeMessage || '',
          status: dto.status ?? 1,
          remark: dto.remark || ''
        },
        include: { bot: true, tenant: true }
      });

      return this.toSafeChannel(channel);
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async update(idText: string, dto: UpdateChannelDto, user?: JwtPayload) {
    const scopeTenantId = this.tenantContext.resolveTenantScope(user);
    const id = this.parseId(idText);
    const existing = await this.findActiveById(id, scopeTenantId);
    const tenantId = existing.tenantId;
    if (dto.channelType !== undefined) {
      await this.tenantAccess.assertChannelTypeAllowed(tenantId, dto.channelType);
    }
    const botId =
      dto.botId !== undefined ? await this.validateBotId(dto.botId, tenantId) : undefined;

    const data: Prisma.ChannelUpdateInput = {};
    if (dto.channelName !== undefined) data.channelName = dto.channelName;
    if (dto.channelKey !== undefined) data.channelKey = dto.channelKey;
    if (dto.channelType !== undefined) data.channelType = dto.channelType;
    if (dto.appId !== undefined) data.appId = dto.appId;
    if (dto.appSecret !== undefined) {
      data.appSecretCipher = dto.appSecret ? this.cryptoService.encrypt(dto.appSecret) : '';
    }
    if (dto.token !== undefined) {
      data.tokenCipher = dto.token ? this.cryptoService.encrypt(dto.token) : '';
    }
    if (dto.encodingAesKey !== undefined) {
      data.aesKeyCipher = dto.encodingAesKey ? this.cryptoService.encrypt(dto.encodingAesKey) : '';
    }
    if (dto.botId !== undefined) {
      data.bot = botId ? { connect: { id: botId } } : { disconnect: true };
    }
    if (dto.callbackUrl !== undefined) data.callbackUrl = dto.callbackUrl;
    if (dto.allowedOrigins !== undefined) data.allowedOrigins = this.normalizeAllowedOrigins(dto.allowedOrigins);
    if (dto.widgetTitle !== undefined) data.widgetTitle = dto.widgetTitle;
    if (dto.widgetPrimaryColor !== undefined) data.widgetPrimaryColor = dto.widgetPrimaryColor;
    if (dto.widgetWelcomeMessage !== undefined) data.widgetWelcomeMessage = dto.widgetWelcomeMessage;
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.remark !== undefined) data.remark = dto.remark;

    try {
      const channel = await this.prisma.channel.update({
        where: { id },
        data,
        include: { bot: true, tenant: true }
      });

      return this.toSafeChannel(channel);
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async updateStatus(idText: string, status: number, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    const id = this.parseId(idText);
    await this.findActiveById(id, tenantId);

    const channel = await this.prisma.channel.update({
      where: { id },
      data: { status },
      include: { bot: true, tenant: true }
    });

    return this.toSafeChannel(channel);
  }

  async callbackUrl(idText: string, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    const channel = await this.findActiveById(this.parseId(idText), tenantId);

    return {
      callbackUrl: channel.callbackUrl || this.buildDefaultCallbackUrl(channel.channelType, channel.channelKey)
    };
  }

  async test(idText: string, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    const channel = await this.findActiveById(this.parseId(idText), tenantId);
    const missingFields: string[] = [];

    if (!this.isWebWidgetChannel(channel.channelType)) {
      if (!channel.appId) missingFields.push('AppID');
      if (!channel.tokenCipher) missingFields.push('Token');
    }
    if (!channel.botId) missingFields.push('绑定机器人');

    return {
      success: missingFields.length === 0,
      missingFields,
      callbackUrl: channel.callbackUrl || this.buildDefaultCallbackUrl(channel.channelType, channel.channelKey)
    };
  }

  async verifyWechatSignature(
    channelKey: string,
    payload: {
      signature: string;
      timestamp: string;
      nonce: string;
    }
  ): Promise<WechatCallbackChannel | null> {
    const channel = await this.findActiveByChannelKey(channelKey);
    await this.tenantAccess.assertChannelTypeAllowed(channel.tenantId, channel.channelType);
    const token = this.cryptoService.decrypt(channel.tokenCipher);
    if (!token) {
      return null;
    }

    const expected = [token, payload.timestamp, payload.nonce]
      .sort()
      .join('');
    const digest = createHash('sha1').update(expected).digest('hex');

    if (digest !== payload.signature) {
      return null;
    }

    return {
      id: channel.id,
      tenantId: channel.tenantId,
      botId: channel.botId,
      appId: channel.appId,
      appSecretCipher: channel.appSecretCipher
    };
  }

  async sendWechatCustomerText(channel: WechatCallbackChannel, openId: string, content: string) {
    if (!channel.appId || !channel.appSecretCipher) {
      throw new BadRequestException('微信公众号未配置 AppID 或 AppSecret');
    }
    if (!openId || !content) {
      return;
    }

    await this.sendWechatCustomerTextWithRetry(channel, openId, content, true);
  }

  async remove(idText: string, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    const id = this.parseId(idText);
    await this.findActiveById(id, tenantId);

    await this.prisma.channel.update({
      where: { id },
      data: { isDeleted: true }
    });

    return { success: true };
  }

  private buildWhere(query: QueryChannelDto, tenantId?: bigint): Prisma.ChannelWhereInput {
    const where: Prisma.ChannelWhereInput = {
      isDeleted: false
    };
    if (tenantId) {
      where.tenantId = tenantId;
    }

    if (query.keyword) {
      where.OR = [
        { channelName: { contains: query.keyword, mode: 'insensitive' } },
        { channelKey: { contains: query.keyword, mode: 'insensitive' } },
        { appId: { contains: query.keyword, mode: 'insensitive' } }
      ];
    }

    if (query.channelType) {
      where.channelType = query.channelType;
    }

    if (query.botId !== undefined) {
      where.botId = BigInt(query.botId);
    }

    if (query.status !== undefined) {
      where.status = query.status;
    }

    return where;
  }

  private async findActiveById(id: bigint, tenantId?: bigint) {
    const channel = await this.prisma.channel.findFirst({
      where: {
        id,
        ...(tenantId ? { tenantId } : {}),
        isDeleted: false
      },
      include: { bot: true, tenant: true }
    });

    if (!channel) {
      throw new NotFoundException('渠道不存在');
    }

    return channel;
  }

  private async findActiveByChannelKey(channelKey: string) {
    const channel = await this.prisma.channel.findFirst({
      where: {
        channelKey,
        isDeleted: false,
        status: 1,
        tenant: {
          isDeleted: false,
          status: 1
        }
      }
    });

    if (!channel) {
      throw new NotFoundException('渠道不存在或未启用');
    }

    return channel;
  }

  private async validateBotId(value: string | null | undefined, tenantId: bigint) {
    const botId = this.parseOptionalId(value);
    if (!botId) {
      return null;
    }

    const bot = await this.prisma.bot.findFirst({
      where: {
        id: botId,
        tenantId,
        isDeleted: false
      }
    });

    if (!bot) {
      throw new BadRequestException('绑定机器人不存在');
    }

    return botId;
  }

  private buildCallbackPath(channelKey: string) {
    return `/api/channels/wechat/${channelKey}/callback`;
  }

  private async sendWechatCustomerTextWithRetry(
    channel: WechatCallbackChannel,
    openId: string,
    content: string,
    canRetry: boolean
  ): Promise<void> {
    const accessToken = await this.getWechatAccessToken(channel);
    const response = await fetch(
      `https://api.weixin.qq.com/cgi-bin/message/custom/send?access_token=${encodeURIComponent(accessToken)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          touser: openId,
          msgtype: 'text',
          text: {
            content
          }
        })
      }
    );
    const data = (await response.json().catch(() => ({}))) as WechatApiResponse;
    if (!response.ok || data.errcode) {
      if (canRetry && this.isWechatAccessTokenError(data.errcode)) {
        this.wechatAccessTokens.delete(channel.appId);
        return this.sendWechatCustomerTextWithRetry(channel, openId, content, false);
      }

      throw new BadRequestException(
        data.errmsg ? `微信客服消息发送失败：${data.errmsg}` : '微信客服消息发送失败'
      );
    }
  }

  private async getWechatAccessToken(channel: WechatCallbackChannel) {
    const cached = this.wechatAccessTokens.get(channel.appId);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.token;
    }

    const appSecret = this.cryptoService.decrypt(channel.appSecretCipher);
    const url = new URL('https://api.weixin.qq.com/cgi-bin/token');
    url.searchParams.set('grant_type', 'client_credential');
    url.searchParams.set('appid', channel.appId);
    url.searchParams.set('secret', appSecret);

    const response = await fetch(url);
    const data = (await response.json().catch(() => ({}))) as WechatAccessTokenResponse;
    if (!response.ok || !data.access_token) {
      throw new BadRequestException(
        data.errmsg ? `微信 access_token 获取失败：${data.errmsg}` : '微信 access_token 获取失败'
      );
    }

    const expiresIn = Math.max(60, Number(data.expires_in || 7200) - 300);
    this.wechatAccessTokens.set(channel.appId, {
      token: data.access_token,
      expiresAt: Date.now() + expiresIn * 1000
    });

    return data.access_token;
  }

  private isWechatAccessTokenError(errcode: number | undefined) {
    return errcode === 40001 || errcode === 40014 || errcode === 42001;
  }

  private buildDefaultCallbackUrl(channelType: string, channelKey: string) {
    return this.isWebWidgetChannel(channelType) ? '' : this.buildCallbackPath(channelKey);
  }

  private isWebWidgetChannel(channelType: string) {
    return channelType === 'web_widget' || channelType === 'website';
  }

  private normalizeAllowedOrigins(origins: string[] | null | undefined) {
    if (!origins) {
      return [];
    }

    return Array.from(
      new Set(
        origins
          .map((item) => this.normalizeOrigin(item))
          .filter(Boolean)
      )
    );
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

  private handlePrismaError(error: unknown): never {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new BadRequestException('渠道标识已存在');
    }

    throw error;
  }

  private toSafeChannel(channel: ChannelWithBot) {
    return {
      id: channel.id.toString(),
      tenantId: channel.tenantId.toString(),
      tenantName: channel.tenant && !channel.tenant.isDeleted ? channel.tenant.tenantName : '',
      channelName: channel.channelName,
      channelKey: channel.channelKey,
      channelType: channel.channelType,
      appId: channel.appId,
      hasAppSecret: Boolean(channel.appSecretCipher),
      hasToken: Boolean(channel.tokenCipher),
      hasEncodingAesKey: Boolean(channel.aesKeyCipher),
      botId: channel.botId?.toString() || '',
      botName: channel.bot && !channel.bot.isDeleted ? channel.bot.botName : '',
      callbackUrl: channel.callbackUrl || this.buildDefaultCallbackUrl(channel.channelType, channel.channelKey),
      allowedOrigins: this.toStringArray(channel.allowedOrigins),
      widgetTitle: channel.widgetTitle,
      widgetPrimaryColor: channel.widgetPrimaryColor,
      widgetWelcomeMessage: channel.widgetWelcomeMessage,
      status: channel.status,
      createdAt: channel.createdAt,
      updatedAt: channel.updatedAt,
      remark: channel.remark
    };
  }

  private toStringArray(value: Prisma.JsonValue) {
    if (!Array.isArray(value)) {
      return [];
    }

    return value.filter((item): item is string => typeof item === 'string');
  }
}
