import { Injectable } from '@nestjs/common';
import { TenantContextService } from '../common/services/tenant-context.service';
import { JwtPayload } from '../common/types/jwt-payload.type';
import { PrismaService } from '../database/prisma.service';
import { UpdateSettingsDto } from './dto/update-settings.dto';

const DEFAULT_SETTINGS = {
  systemName: 'AI 客服系统',
  globalManualContact: '',
  globalDefaultFallbackReply: '抱歉，当前暂时无法回答，请联系人工客服。',
  logRetentionDays: 180
};

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService
  ) {}

  async detail(user?: JwtPayload) {
    const tenantId = await this.resolveSettingsTenant(user);
    const settings = await this.prisma.systemSetting.findMany({
      where: {
        tenantId,
        groupName: 'system',
        isDeleted: false
      }
    });

    const map = new Map(settings.map((item) => [item.settingKey, item.settingValue]));
    return {
      systemName: map.get('systemName') || DEFAULT_SETTINGS.systemName,
      globalManualContact:
        map.get('globalManualContact') || DEFAULT_SETTINGS.globalManualContact,
      globalDefaultFallbackReply:
        map.get('globalDefaultFallbackReply') || DEFAULT_SETTINGS.globalDefaultFallbackReply,
      logRetentionDays: Number(map.get('logRetentionDays') || DEFAULT_SETTINGS.logRetentionDays)
    };
  }

  async update(dto: UpdateSettingsDto, user?: JwtPayload) {
    const tenantId = await this.resolveSettingsTenant(user);
    const next = {
      ...(await this.detail(user)),
      ...dto
    };

    await this.prisma.$transaction([
      this.upsertSetting(tenantId, 'systemName', String(next.systemName), 'string', '系统名称'),
      this.upsertSetting(
        tenantId,
        'globalManualContact',
        String(next.globalManualContact),
        'string',
        '全局人工客服联系方式'
      ),
      this.upsertSetting(
        tenantId,
        'globalDefaultFallbackReply',
        String(next.globalDefaultFallbackReply),
        'string',
        '全局默认兜底话术'
      ),
      this.upsertSetting(
        tenantId,
        'logRetentionDays',
        String(next.logRetentionDays),
        'number',
        '日志保留天数'
      )
    ]);

    return this.detail(user);
  }

  private upsertSetting(
    tenantId: bigint,
    settingKey: string,
    settingValue: string,
    valueType: string,
    remark: string
  ) {
    return this.prisma.systemSetting.upsert({
      where: {
        tenantId_settingKey: {
          tenantId,
          settingKey
        }
      },
      create: {
        tenantId,
        settingKey,
        settingValue,
        valueType,
        groupName: 'system',
        status: 1,
        remark
      },
      update: {
        settingValue,
        valueType,
        groupName: 'system',
        status: 1,
        isDeleted: false,
        remark
      }
    });
  }

  private async resolveSettingsTenant(user?: JwtPayload) {
    const scopeTenantId = this.tenantContext.resolveTenantScope(user);
    if (scopeTenantId) {
      return scopeTenantId;
    }

    const tenant = await this.prisma.tenant.findFirst({
      where: {
        isDeleted: false
      },
      orderBy: [{ tenantCode: 'asc' }, { id: 'asc' }]
    });
    if (!tenant) {
      throw new Error('暂无可用租户，无法读取系统设置');
    }

    return tenant.id;
  }
}
