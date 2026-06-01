import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

export type PlanFeatureKey =
  | 'aiBasicReply'
  | 'knowledgeBase'
  | 'webWidgetChannel'
  | 'wechatChannel'
  | 'customModelConfig';

export type PlanLimitKey =
  | 'maxAdminUsers'
  | 'maxBots'
  | 'maxChannels'
  | 'maxKnowledgeBases'
  | 'maxFaqs'
  | 'retentionDays';

export type TenantAccess = {
  tenant: {
    id: string;
    tenantName: string;
    tenantCode: string;
    allowedChannelTypes: string[];
    rateLimitPerMinute: number;
    status: number;
  };
  plan: {
    id: string;
    planCode: string;
    planName: string;
    features: Record<string, boolean>;
    limits: Record<string, number>;
  };
};

const DEFAULT_FEATURES: Record<PlanFeatureKey, boolean> = {
  aiBasicReply: true,
  knowledgeBase: false,
  webWidgetChannel: true,
  wechatChannel: false,
  customModelConfig: true
};

const DEFAULT_LIMITS: Record<PlanLimitKey, number> = {
  maxAdminUsers: 1,
  maxBots: 1,
  maxChannels: 1,
  maxKnowledgeBases: 0,
  maxFaqs: 0,
  retentionDays: 30
};

type RateBucket = {
  minute: number;
  count: number;
};

@Injectable()
export class TenantAccessService {
  private readonly rateBuckets = new Map<string, RateBucket>();

  constructor(private readonly prisma: PrismaService) {}

  async getTenantAccess(tenantId: bigint): Promise<TenantAccess> {
    const tenant = await this.prisma.tenant.findFirst({
      where: {
        id: tenantId,
        isDeleted: false
      }
    });
    if (!tenant || tenant.status !== 1) {
      throw new ForbiddenException('租户不存在或已禁用');
    }

    const subscription = await this.prisma.tenantSubscription.findFirst({
      where: {
        tenantId,
        status: 1,
        isDeleted: false,
        OR: [{ expiredAt: null }, { expiredAt: { gt: new Date() } }],
        plan: {
          status: 1,
          isDeleted: false
        }
      },
      include: {
        plan: true
      },
      orderBy: [{ startedAt: 'desc' }, { id: 'desc' }]
    });
    if (!subscription) {
      throw new ForbiddenException('租户未分配有效套餐');
    }

    return {
      tenant: {
        id: tenant.id.toString(),
        tenantName: tenant.tenantName,
        tenantCode: tenant.tenantCode,
        allowedChannelTypes: this.toStringArray(tenant.allowedChannelTypes),
        rateLimitPerMinute: tenant.rateLimitPerMinute,
        status: tenant.status
      },
      plan: {
        id: subscription.plan.id.toString(),
        planCode: subscription.plan.planCode,
        planName: subscription.plan.planName,
        features: this.readFeatures(subscription.plan.features),
        limits: this.readLimits(subscription.plan.limits)
      }
    };
  }

  async assertFeature(tenantId: bigint, key: PlanFeatureKey) {
    const access = await this.getTenantAccess(tenantId);
    if (!access.plan.features[key]) {
      throw new ForbiddenException('当前套餐不支持该功能');
    }
  }

  async assertLimit(tenantId: bigint, key: PlanLimitKey, currentCount: number, label: string) {
    const access = await this.getTenantAccess(tenantId);
    const limit = access.plan.limits[key] ?? 0;
    if (limit <= 0 || currentCount >= limit) {
      throw new ForbiddenException(`当前套餐最多允许 ${limit} 个${label}`);
    }
  }

  async assertChannelTypeAllowed(tenantId: bigint, channelType: string) {
    const access = await this.getTenantAccess(tenantId);
    const normalized = this.normalizeChannelType(channelType);
    if (!access.tenant.allowedChannelTypes.includes(normalized)) {
      throw new ForbiddenException('当前租户未开放该渠道类型');
    }
  }

  async assertRateLimit(tenantId: bigint) {
    const access = await this.getTenantAccess(tenantId);
    const limit = access.tenant.rateLimitPerMinute;
    if (limit <= 0) {
      return;
    }

    const nowMinute = Math.floor(Date.now() / 60000);
    const key = tenantId.toString();
    const current = this.rateBuckets.get(key);
    const next =
      current && current.minute === nowMinute
        ? { minute: nowMinute, count: current.count + 1 }
        : { minute: nowMinute, count: 1 };
    this.rateBuckets.set(key, next);

    if (next.count > limit) {
      throw new HttpException('当前租户请求过于频繁，请稍后再试', HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  async incrementMonthlyUsage(
    tx: Prisma.TransactionClient,
    tenantId: bigint,
    params: {
      isSuccess: boolean;
      isFallback: boolean;
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
    }
  ) {
    const month = this.currentMonth();
    await tx.tenantUsageMonthly.upsert({
      where: {
        tenantId_month: {
          tenantId,
          month
        }
      },
      create: {
        tenantId,
        month,
        messageCount: 1,
        aiReplyCount: params.isSuccess ? 1 : 0,
        fallbackCount: params.isFallback ? 1 : 0,
        promptTokens: params.promptTokens,
        completionTokens: params.completionTokens,
        totalTokens: params.totalTokens
      },
      update: {
        messageCount: { increment: 1 },
        aiReplyCount: { increment: params.isSuccess ? 1 : 0 },
        fallbackCount: { increment: params.isFallback ? 1 : 0 },
        promptTokens: { increment: params.promptTokens },
        completionTokens: { increment: params.completionTokens },
        totalTokens: { increment: params.totalTokens }
      }
    });
  }

  normalizeChannelType(channelType: string) {
    const normalized = channelType.trim();
    if (normalized === 'website') {
      return 'web_widget';
    }
    if (
      normalized === 'wechat_service' ||
      normalized === 'wechat_official' ||
      normalized === 'wechat_service_account' ||
      normalized === 'wechat_official_account'
    ) {
      return 'wechat';
    }

    return normalized;
  }

  private readFeatures(value: Prisma.JsonValue) {
    const record = this.toRecord(value);
    return Object.fromEntries(
      Object.entries(DEFAULT_FEATURES).map(([key, fallback]) => [key, this.toBoolean(record[key], fallback)])
    );
  }

  private readLimits(value: Prisma.JsonValue) {
    const record = this.toRecord(value);
    return Object.fromEntries(
      Object.entries(DEFAULT_LIMITS).map(([key, fallback]) => [key, this.toNumber(record[key], fallback)])
    );
  }

  private toRecord(value: Prisma.JsonValue) {
    if (!value || Array.isArray(value) || typeof value !== 'object') {
      return {};
    }

    return value as Record<string, unknown>;
  }

  private toBoolean(value: unknown, fallback: boolean) {
    return typeof value === 'boolean' ? value : fallback;
  }

  private toNumber(value: unknown, fallback: number) {
    const numberValue = Number(value);
    return Number.isFinite(numberValue) ? numberValue : fallback;
  }

  private toStringArray(value: Prisma.JsonValue) {
    if (!Array.isArray(value)) {
      return [];
    }

    return value.filter((item): item is string => typeof item === 'string');
  }

  private currentMonth() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }
}
