import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TenantContextService } from '../common/services/tenant-context.service';
import { JwtPayload } from '../common/types/jwt-payload.type';
import { PrismaService } from '../database/prisma.service';

type RecentRecord = Prisma.ChatRecordGetPayload<{
  include: {
    channel: true;
    bot: true;
  };
}>;

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService
  ) {}

  async summary(user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    const { start, end } = this.todayRange();
    const where: Prisma.ChatRecordWhereInput = {
      isDeleted: false,
      createdAt: {
        gte: start,
        lt: end
      }
    };
    if (tenantId) {
      where.tenantId = tenantId;
    }

    const [todayMessageCount, todayAiReplyCount, todayFallbackCount, todayFailedCount] =
      await this.prisma.$transaction([
        this.prisma.chatRecord.count({ where }),
        this.prisma.chatRecord.count({
          where: {
            ...where,
            isSuccess: true
          }
        }),
        this.prisma.chatRecord.count({
          where: {
            ...where,
            isFallback: true
          }
        }),
        this.prisma.chatRecord.count({
          where: {
            ...where,
            isSuccess: false
          }
        })
      ]);

    return {
      todayMessageCount,
      todayAiReplyCount,
      todayFallbackCount,
      todayFailedCount
    };
  }

  async recentRecords(user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    const records = await this.prisma.chatRecord.findMany({
      where: {
        ...(tenantId ? { tenantId } : {}),
        isDeleted: false
      },
      include: {
        channel: true,
        bot: true
      },
      orderBy: {
        createdAt: 'desc'
      },
      take: 10
    });

    return records.map((item) => this.toSafeRecord(item));
  }

  private todayRange() {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const end = new Date(start);
    end.setDate(start.getDate() + 1);

    return { start, end };
  }

  private toSafeRecord(record: RecentRecord) {
    return {
      id: record.id.toString(),
      createdAt: record.createdAt,
      channelId: record.channelId?.toString() || '',
      channelName: record.channel && !record.channel.isDeleted ? record.channel.channelName : '',
      botId: record.botId?.toString() || '',
      botName: record.bot && !record.bot.isDeleted ? record.bot.botName : '',
      externalUserId: record.externalUserId,
      userQuestion: record.userQuestion,
      aiReply: record.aiReply,
      isSuccess: record.isSuccess,
      isFallback: record.isFallback,
      fallbackType: record.fallbackType,
      isNeedHuman: record.isNeedHuman,
      latencyMs: record.latencyMs
    };
  }
}
