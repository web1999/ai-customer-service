import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TenantAccessService } from '../common/services/tenant-access.service';
import { TenantContextService } from '../common/services/tenant-context.service';
import { JwtPayload } from '../common/types/jwt-payload.type';
import { CryptoService } from '../common/utils/crypto.service';
import { PrismaService } from '../database/prisma.service';
import { CreateModelConfigDto } from './dto/create-model-config.dto';
import { QueryModelConfigDto } from './dto/query-model-config.dto';
import { UpdateModelConfigDto } from './dto/update-model-config.dto';

@Injectable()
export class ModelProvidersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cryptoService: CryptoService,
    private readonly tenantContext: TenantContextService,
    private readonly tenantAccess: TenantAccessService
  ) {}

  async list(query: QueryModelConfigDto, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    const page = query.page || 1;
    const pageSize = query.pageSize || 20;
    const where = this.buildWhere(query, tenantId);

    const [items, total] = await this.prisma.$transaction([
      this.prisma.modelConfig.findMany({
        where,
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      this.prisma.modelConfig.count({ where })
    ]);

    return {
      items: items.map((item) => this.toSafeModelConfig(item)),
      total,
      page,
      pageSize
    };
  }

  async detail(idText: string, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    const modelConfig = await this.findActiveById(this.parseId(idText), tenantId);
    return this.toSafeModelConfig(modelConfig);
  }

  async create(dto: CreateModelConfigDto, user?: JwtPayload) {
    const tenantId = this.tenantContext.requireTenant(user);
    await this.tenantAccess.assertFeature(tenantId, 'customModelConfig');
    const modelUsage = dto.modelUsage || 'chat';
    if (dto.isDefault) {
      await this.unsetDefault(tenantId, modelUsage);
    }

    const modelConfig = await this.prisma.modelConfig.create({
      data: {
        tenantId,
        configName: dto.configName,
        providerName: dto.providerName || '',
        providerType: dto.providerType || 'openai_compatible',
        modelUsage,
        baseUrl: dto.baseUrl,
        apiKeyCipher: dto.apiKey ? this.cryptoService.encrypt(dto.apiKey) : '',
        modelName: dto.modelName,
        embeddingDimension: dto.embeddingDimension ?? 0,
        temperature: dto.temperature ?? 0.7,
        maxTokens: dto.maxTokens ?? 1024,
        timeoutMs: dto.timeoutMs ?? 60000,
        isDefault: dto.isDefault ?? false,
        status: dto.status ?? 1,
        remark: dto.remark || ''
      }
    });

    return this.toSafeModelConfig(modelConfig);
  }

  async update(idText: string, dto: UpdateModelConfigDto, user?: JwtPayload) {
    const scopeTenantId = this.tenantContext.resolveTenantScope(user);
    const id = this.parseId(idText);
    const existing = await this.findActiveById(id, scopeTenantId);
    const tenantId = existing.tenantId;
    await this.tenantAccess.assertFeature(tenantId, 'customModelConfig');
    const modelUsage = dto.modelUsage || existing.modelUsage;

    if (
      dto.isDefault ||
      (existing.isDefault && dto.modelUsage && dto.modelUsage !== existing.modelUsage)
    ) {
      await this.unsetDefault(tenantId, modelUsage, id);
    }

    const data: Prisma.ModelConfigUpdateInput = {};
    if (dto.configName !== undefined) data.configName = dto.configName;
    if (dto.providerName !== undefined) data.providerName = dto.providerName;
    if (dto.providerType !== undefined) data.providerType = dto.providerType;
    if (dto.modelUsage !== undefined) data.modelUsage = dto.modelUsage;
    if (dto.baseUrl !== undefined) data.baseUrl = dto.baseUrl;
    if (dto.apiKey !== undefined) {
      data.apiKeyCipher = dto.apiKey ? this.cryptoService.encrypt(dto.apiKey) : '';
    }
    if (dto.modelName !== undefined) data.modelName = dto.modelName;
    if (dto.embeddingDimension !== undefined) data.embeddingDimension = dto.embeddingDimension;
    if (dto.temperature !== undefined) data.temperature = dto.temperature;
    if (dto.maxTokens !== undefined) data.maxTokens = dto.maxTokens;
    if (dto.timeoutMs !== undefined) data.timeoutMs = dto.timeoutMs;
    if (dto.isDefault !== undefined) data.isDefault = dto.isDefault;
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.remark !== undefined) data.remark = dto.remark;

    const modelConfig = await this.prisma.modelConfig.update({
      where: { id },
      data
    });

    return this.toSafeModelConfig(modelConfig);
  }

  async updateStatus(idText: string, status: number, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    const id = this.parseId(idText);
    await this.findActiveById(id, tenantId);

    const modelConfig = await this.prisma.modelConfig.update({
      where: { id },
      data: { status }
    });

    return this.toSafeModelConfig(modelConfig);
  }

  async setDefault(idText: string, user?: JwtPayload) {
    const scopeTenantId = this.tenantContext.resolveTenantScope(user);
    const id = this.parseId(idText);
    const modelConfig = await this.findActiveById(id, scopeTenantId);
    await this.unsetDefault(modelConfig.tenantId, modelConfig.modelUsage, id);

    const updated = await this.prisma.modelConfig.update({
      where: { id },
      data: { isDefault: true }
    });

    return this.toSafeModelConfig(updated);
  }

  async remove(idText: string, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    const id = this.parseId(idText);
    await this.findActiveById(id, tenantId);

    await this.prisma.modelConfig.update({
      where: { id },
      data: {
        isDeleted: true,
        isDefault: false
      }
    });

    return { success: true };
  }

  private buildWhere(query: QueryModelConfigDto, tenantId?: bigint): Prisma.ModelConfigWhereInput {
    const where: Prisma.ModelConfigWhereInput = {
      isDeleted: false
    };
    if (tenantId) {
      where.tenantId = tenantId;
    }

    if (query.keyword) {
      where.OR = [
        { configName: { contains: query.keyword, mode: 'insensitive' } },
        { providerName: { contains: query.keyword, mode: 'insensitive' } },
        { modelName: { contains: query.keyword, mode: 'insensitive' } }
      ];
    }

    if (query.status !== undefined) {
      where.status = query.status;
    }

    if (query.modelUsage) {
      where.modelUsage = query.modelUsage;
    }

    if (query.isDefault !== undefined) {
      where.isDefault = query.isDefault;
    }

    return where;
  }

  private async findActiveById(id: bigint, tenantId?: bigint) {
    const modelConfig = await this.prisma.modelConfig.findFirst({
      where: {
        id,
        ...(tenantId ? { tenantId } : {}),
        isDeleted: false
      }
    });

    if (!modelConfig) {
      throw new NotFoundException('模型配置不存在');
    }

    return modelConfig;
  }

  private async unsetDefault(tenantId: bigint, modelUsage: string, exceptId?: bigint) {
    await this.prisma.modelConfig.updateMany({
      where: {
        tenantId,
        modelUsage,
        isDefault: true,
        isDeleted: false,
        ...(exceptId ? { id: { not: exceptId } } : {})
      },
      data: {
        isDefault: false
      }
    });
  }

  private parseId(idText: string) {
    if (!/^\d+$/.test(idText)) {
      throw new BadRequestException('ID 格式不正确');
    }

    return BigInt(idText);
  }

  private toSafeModelConfig(modelConfig: {
    id: bigint;
    configName: string;
    providerName: string;
    providerType: string;
    modelUsage: string;
    baseUrl: string;
    apiKeyCipher: string;
    modelName: string;
    embeddingDimension: number;
    temperature: Prisma.Decimal;
    maxTokens: number;
    timeoutMs: number;
    isDefault: boolean;
    status: number;
    createdAt: Date;
    updatedAt: Date;
    remark: string;
  }) {
    return {
      id: modelConfig.id.toString(),
      configName: modelConfig.configName,
      providerName: modelConfig.providerName,
      providerType: modelConfig.providerType,
      modelUsage: modelConfig.modelUsage,
      baseUrl: modelConfig.baseUrl,
      hasApiKey: Boolean(modelConfig.apiKeyCipher),
      modelName: modelConfig.modelName,
      embeddingDimension: modelConfig.embeddingDimension,
      temperature: modelConfig.temperature.toNumber(),
      maxTokens: modelConfig.maxTokens,
      timeoutMs: modelConfig.timeoutMs,
      isDefault: modelConfig.isDefault,
      status: modelConfig.status,
      createdAt: modelConfig.createdAt,
      updatedAt: modelConfig.updatedAt,
      remark: modelConfig.remark
    };
  }
}
