import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../database/prisma.service';

type TenantBody = {
  tenantName?: string;
  tenantCode?: string;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  allowedChannelTypes?: string[];
  rateLimitPerMinute?: number;
  status?: number;
  remark?: string;
  planId?: string;
  planCode?: string;
  expiredAt?: string | null;
  adminUsername?: string;
  adminPassword?: string;
};

type PlanBody = {
  planName?: string;
  features?: Record<string, unknown>;
  limits?: Record<string, unknown>;
  status?: number;
  remark?: string;
};

type TenantWithPlatformRelations = Prisma.TenantGetPayload<{
  include: {
    adminUsers: true;
    subscriptions: {
      include: { plan: true };
    };
  };
}>;

@Injectable()
export class PlatformService {
  constructor(private readonly prisma: PrismaService) {}

  async listTenants(query: { page?: number; pageSize?: number; keyword?: string; status?: number }) {
    const page = Number(query.page || 1);
    const pageSize = Number(query.pageSize || 20);
    const where: Prisma.TenantWhereInput = {
      isDeleted: false
    };
    if (query.keyword) {
      where.OR = [
        { tenantName: { contains: query.keyword, mode: 'insensitive' } },
        { tenantCode: { contains: query.keyword, mode: 'insensitive' } },
        { contactName: { contains: query.keyword, mode: 'insensitive' } }
      ];
    }
    if (query.status !== undefined) {
      where.status = Number(query.status);
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.tenant.findMany({
        where,
        include: this.tenantInclude(),
        orderBy: [{ createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      this.prisma.tenant.count({ where })
    ]);

    return {
      items: await Promise.all(items.map((item) => this.toSafeTenant(item))),
      total,
      page,
      pageSize
    };
  }

  async tenantDetail(idText: string) {
    const tenant = await this.findTenant(this.parseId(idText));
    return this.toSafeTenant(tenant);
  }

  async createTenant(dto: TenantBody) {
    if (!dto.tenantName?.trim()) {
      throw new BadRequestException('租户名称不能为空');
    }
    if (!dto.tenantCode?.trim()) {
      throw new BadRequestException('租户编码不能为空');
    }

    const plan = await this.resolvePlan(dto);
    const allowedChannelTypes = dto.allowedChannelTypes?.length
      ? dto.allowedChannelTypes
      : this.defaultChannelTypes(plan.features);

    const tenant = await this.prisma.$transaction(async (tx) => {
      const created = await tx.tenant.create({
        data: {
          tenantName: dto.tenantName!.trim(),
          tenantCode: dto.tenantCode!.trim(),
          contactName: dto.contactName || '',
          contactPhone: dto.contactPhone || '',
          contactEmail: dto.contactEmail || '',
          allowedChannelTypes,
          rateLimitPerMinute: dto.rateLimitPerMinute ?? 60,
          status: dto.status ?? 1,
          remark: dto.remark || ''
        }
      });

      await tx.tenantSubscription.create({
        data: {
          tenantId: created.id,
          planId: plan.id,
          expiredAt: this.parseDate(dto.expiredAt),
          status: 1,
          remark: '平台后台创建'
        }
      });

      await this.createTenantAdminIfNeeded(tx, created.id, dto);

      return tx.tenant.findFirstOrThrow({
        where: { id: created.id },
        include: this.tenantInclude()
      });
    });

    return this.toSafeTenant(tenant);
  }

  async updateTenant(idText: string, dto: TenantBody) {
    const id = this.parseId(idText);
    await this.findTenant(id);

    const data: Prisma.TenantUpdateInput = {};
    if (dto.tenantName !== undefined) data.tenantName = dto.tenantName;
    if (dto.contactName !== undefined) data.contactName = dto.contactName;
    if (dto.contactPhone !== undefined) data.contactPhone = dto.contactPhone;
    if (dto.contactEmail !== undefined) data.contactEmail = dto.contactEmail;
    if (dto.allowedChannelTypes !== undefined) data.allowedChannelTypes = dto.allowedChannelTypes;
    if (dto.rateLimitPerMinute !== undefined) data.rateLimitPerMinute = dto.rateLimitPerMinute;
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.remark !== undefined) data.remark = dto.remark;

    const tenant = await this.prisma.$transaction(async (tx) => {
      await tx.tenant.update({
        where: { id },
        data
      });

      if (dto.planId || dto.planCode || dto.expiredAt !== undefined) {
        const plan = await this.resolvePlan(dto);
        await tx.tenantSubscription.updateMany({
          where: { tenantId: id, isDeleted: false, status: 1 },
          data: { status: 0, isDeleted: true }
        });
        await tx.tenantSubscription.create({
          data: {
            tenantId: id,
            planId: plan.id,
            expiredAt: this.parseDate(dto.expiredAt),
            status: 1,
            remark: '平台后台调整'
          }
        });
      }

      await this.createTenantAdminIfNeeded(tx, id, dto);

      return tx.tenant.findFirstOrThrow({
        where: { id },
        include: this.tenantInclude()
      });
    });

    return this.toSafeTenant(tenant);
  }

  async listPlans() {
    const plans = await this.prisma.plan.findMany({
      where: { isDeleted: false },
      orderBy: [{ id: 'asc' }]
    });

    return plans.map((item) => this.toSafePlan(item));
  }

  async updatePlan(idText: string, dto: PlanBody) {
    const id = this.parseId(idText);
    const existing = await this.prisma.plan.findFirst({
      where: { id, isDeleted: false }
    });
    if (!existing) {
      throw new NotFoundException('套餐不存在');
    }

    const plan = await this.prisma.plan.update({
      where: { id },
      data: {
        ...(dto.planName !== undefined ? { planName: dto.planName } : {}),
        ...(dto.features !== undefined ? { features: dto.features as Prisma.InputJsonValue } : {}),
        ...(dto.limits !== undefined ? { limits: dto.limits as Prisma.InputJsonValue } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.remark !== undefined ? { remark: dto.remark } : {})
      }
    });

    return this.toSafePlan(plan);
  }

  async tenantChatRecordSummary(idText: string) {
    const tenantId = this.parseId(idText);
    await this.findTenant(tenantId);
    const records = await this.prisma.chatRecord.findMany({
      where: {
        tenantId,
        isDeleted: false
      },
      include: {
        channel: true,
        bot: true
      },
      orderBy: { createdAt: 'desc' },
      take: 30
    });

    return records.map((record) => ({
      id: record.id.toString(),
      createdAt: record.createdAt,
      channelName: record.channel && !record.channel.isDeleted ? record.channel.channelName : '',
      botName: record.bot && !record.bot.isDeleted ? record.bot.botName : '',
      isSuccess: record.isSuccess,
      isFallback: record.isFallback,
      isNeedHuman: record.isNeedHuman,
      fallbackType: record.fallbackType,
      failureReason: record.failureReason,
      errorMessage: record.errorMessage,
      latencyMs: record.latencyMs,
      promptTokens: record.promptTokens,
      completionTokens: record.completionTokens,
      totalTokens: record.totalTokens
    }));
  }

  private async findTenant(id: bigint) {
    const tenant = await this.prisma.tenant.findFirst({
      where: {
        id,
        isDeleted: false
      },
      include: this.tenantInclude()
    });
    if (!tenant) {
      throw new NotFoundException('租户不存在');
    }

    return tenant;
  }

  private tenantInclude() {
    return {
      adminUsers: {
        where: { isDeleted: false, userRole: 'tenant_admin' },
        orderBy: [{ id: 'asc' }]
      },
      subscriptions: {
        where: { isDeleted: false, status: 1 },
        include: { plan: true },
        orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
        take: 1
      }
    } satisfies Prisma.TenantInclude;
  }

  private async resolvePlan(dto: TenantBody) {
    const where = dto.planId
      ? { id: this.parseId(dto.planId) }
      : { planCode: dto.planCode || 'ai_basic' };
    const plan = await this.prisma.plan.findFirst({
      where: {
        ...where,
        isDeleted: false
      }
    });
    if (!plan) {
      throw new BadRequestException('套餐不存在');
    }

    return plan;
  }

  private async createTenantAdminIfNeeded(
    tx: Prisma.TransactionClient,
    tenantId: bigint,
    dto: TenantBody
  ) {
    if (!dto.adminUsername && !dto.adminPassword) {
      return;
    }
    if (!dto.adminUsername || !dto.adminPassword) {
      throw new BadRequestException('新增管理员账号和密码必须同时填写');
    }

    const maxAdminUsers = await this.maxAdminUsers(tx, tenantId);
    const currentCount = await tx.adminUser.count({
      where: {
        tenantId,
        userRole: 'tenant_admin',
        isDeleted: false
      }
    });
    if (maxAdminUsers <= 0 || currentCount >= maxAdminUsers) {
      throw new BadRequestException(`当前套餐最多允许 ${maxAdminUsers} 个管理员账号`);
    }

    await tx.adminUser.create({
      data: {
        tenantId,
        userRole: 'tenant_admin',
        username: dto.adminUsername,
        passwordHash: await bcrypt.hash(dto.adminPassword, 10),
        displayName: '租户管理员',
        status: 1
      }
    });
  }

  private async maxAdminUsers(tx: Prisma.TransactionClient, tenantId: bigint) {
    const subscription = await tx.tenantSubscription.findFirst({
      where: {
        tenantId,
        status: 1,
        isDeleted: false,
        plan: {
          isDeleted: false
        }
      },
      include: { plan: true },
      orderBy: [{ startedAt: 'desc' }, { id: 'desc' }]
    });
    const limits =
      subscription?.plan.limits &&
      typeof subscription.plan.limits === 'object' &&
      !Array.isArray(subscription.plan.limits)
        ? (subscription.plan.limits as Record<string, unknown>)
        : {};
    const value = Number(limits.maxAdminUsers);

    return Number.isFinite(value) ? value : 1;
  }

  private defaultChannelTypes(features: Prisma.JsonValue) {
    const record =
      features && typeof features === 'object' && !Array.isArray(features)
        ? (features as Record<string, unknown>)
        : {};
    const result: string[] = [];
    if (record.webWidgetChannel !== false) result.push('web_widget');
    if (record.wechatChannel === true) result.push('wechat');

    return result;
  }

  private async toSafeTenant(tenant: TenantWithPlatformRelations) {
    const subscription = tenant.subscriptions[0];
    const [botCount, channelCount, knowledgeBaseCount, faqCount, latestRecord] = await Promise.all([
      this.prisma.bot.count({ where: { tenantId: tenant.id, isDeleted: false } }),
      this.prisma.channel.count({ where: { tenantId: tenant.id, isDeleted: false } }),
      this.prisma.knowledgeBase.count({ where: { tenantId: tenant.id, isDeleted: false } }),
      this.prisma.knowledgeFaq.count({ where: { tenantId: tenant.id, isDeleted: false } }),
      this.prisma.chatRecord.findFirst({
        where: { tenantId: tenant.id, isDeleted: false },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true }
      })
    ]);

    return {
      id: tenant.id.toString(),
      tenantName: tenant.tenantName,
      tenantCode: tenant.tenantCode,
      contactName: tenant.contactName,
      contactPhone: tenant.contactPhone,
      contactEmail: tenant.contactEmail,
      allowedChannelTypes: tenant.allowedChannelTypes,
      rateLimitPerMinute: tenant.rateLimitPerMinute,
      status: tenant.status,
      adminUsers: tenant.adminUsers.map((item) => ({
        id: item.id.toString(),
        username: item.username,
        displayName: item.displayName,
        status: item.status
      })),
      plan: subscription ? this.toSafePlan(subscription.plan) : null,
      subscription: subscription
        ? {
            id: subscription.id.toString(),
            startedAt: subscription.startedAt,
            expiredAt: subscription.expiredAt,
            status: subscription.status
          }
        : null,
      usage: {
        botCount,
        channelCount,
        knowledgeBaseCount,
        faqCount,
        latestMessageAt: latestRecord?.createdAt || null
      },
      createdAt: tenant.createdAt,
      updatedAt: tenant.updatedAt,
      remark: tenant.remark
    };
  }

  private toSafePlan(plan: {
    id: bigint;
    planCode: string;
    planName: string;
    features: Prisma.JsonValue;
    limits: Prisma.JsonValue;
    status: number;
    createdAt: Date;
    updatedAt: Date;
    remark: string;
  }) {
    return {
      id: plan.id.toString(),
      planCode: plan.planCode,
      planName: plan.planName,
      features: plan.features,
      limits: plan.limits,
      status: plan.status,
      createdAt: plan.createdAt,
      updatedAt: plan.updatedAt,
      remark: plan.remark
    };
  }

  private parseId(idText: string) {
    if (!/^\d+$/.test(idText)) {
      throw new BadRequestException('ID 格式不正确');
    }

    return BigInt(idText);
  }

  private parseDate(value: string | null | undefined) {
    if (!value) {
      return null;
    }

    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
}
