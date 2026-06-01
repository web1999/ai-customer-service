import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TenantContextService } from '../common/services/tenant-context.service';
import { JwtPayload } from '../common/types/jwt-payload.type';
import { PrismaService } from '../database/prisma.service';
import { CreatePromptDto } from './dto/create-prompt.dto';
import { QueryPromptDto } from './dto/query-prompt.dto';
import { UpdatePromptDto } from './dto/update-prompt.dto';

@Injectable()
export class PromptsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService
  ) {}

  async list(query: QueryPromptDto, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    const page = query.page || 1;
    const pageSize = query.pageSize || 20;
    const where = this.buildWhere(query, tenantId);

    const [items, total] = await this.prisma.$transaction([
      this.prisma.prompt.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      this.prisma.prompt.count({ where })
    ]);

    return {
      items: items.map((item) => this.toSafePrompt(item)),
      total,
      page,
      pageSize
    };
  }

  async detail(idText: string, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    const prompt = await this.findActiveById(this.parseId(idText), tenantId);
    return this.toSafePrompt(prompt);
  }

  async create(dto: CreatePromptDto, user?: JwtPayload) {
    const tenantId = this.tenantContext.requireTenant(user);
    const prompt = await this.prisma.prompt.create({
      data: {
        tenantId,
        promptName: dto.promptName,
        systemPrompt: dto.systemPrompt,
        replyStyle: dto.replyStyle || '',
        forbiddenRule: dto.forbiddenRule || '',
        fallbackRule: dto.fallbackRule || '',
        status: dto.status ?? 1,
        remark: dto.remark || ''
      }
    });

    return this.toSafePrompt(prompt);
  }

  async update(idText: string, dto: UpdatePromptDto, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    const id = this.parseId(idText);
    await this.findActiveById(id, tenantId);

    const data: Prisma.PromptUpdateInput = {};
    if (dto.promptName !== undefined) data.promptName = dto.promptName;
    if (dto.systemPrompt !== undefined) data.systemPrompt = dto.systemPrompt;
    if (dto.replyStyle !== undefined) data.replyStyle = dto.replyStyle;
    if (dto.forbiddenRule !== undefined) data.forbiddenRule = dto.forbiddenRule;
    if (dto.fallbackRule !== undefined) data.fallbackRule = dto.fallbackRule;
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.remark !== undefined) data.remark = dto.remark;

    const prompt = await this.prisma.prompt.update({
      where: { id },
      data
    });

    return this.toSafePrompt(prompt);
  }

  async updateStatus(idText: string, status: number, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    const id = this.parseId(idText);
    await this.findActiveById(id, tenantId);

    const prompt = await this.prisma.prompt.update({
      where: { id },
      data: { status }
    });

    return this.toSafePrompt(prompt);
  }

  async remove(idText: string, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    const id = this.parseId(idText);
    await this.findActiveById(id, tenantId);

    await this.prisma.prompt.update({
      where: { id },
      data: { isDeleted: true }
    });

    return { success: true };
  }

  private buildWhere(query: QueryPromptDto, tenantId?: bigint): Prisma.PromptWhereInput {
    const where: Prisma.PromptWhereInput = {
      isDeleted: false
    };
    if (tenantId) {
      where.tenantId = tenantId;
    }

    if (query.keyword) {
      where.OR = [
        { promptName: { contains: query.keyword, mode: 'insensitive' } },
        { systemPrompt: { contains: query.keyword, mode: 'insensitive' } },
        { replyStyle: { contains: query.keyword, mode: 'insensitive' } }
      ];
    }

    if (query.status !== undefined) {
      where.status = query.status;
    }

    return where;
  }

  private async findActiveById(id: bigint, tenantId?: bigint) {
    const prompt = await this.prisma.prompt.findFirst({
      where: {
        id,
        ...(tenantId ? { tenantId } : {}),
        isDeleted: false
      }
    });

    if (!prompt) {
      throw new NotFoundException('提示词不存在');
    }

    return prompt;
  }

  private parseId(idText: string) {
    if (!/^\d+$/.test(idText)) {
      throw new BadRequestException('ID 格式不正确');
    }

    return BigInt(idText);
  }

  private toSafePrompt(prompt: {
    id: bigint;
    promptName: string;
    systemPrompt: string;
    replyStyle: string;
    forbiddenRule: string;
    fallbackRule: string;
    status: number;
    createdAt: Date;
    updatedAt: Date;
    remark: string;
  }) {
    return {
      id: prompt.id.toString(),
      promptName: prompt.promptName,
      systemPrompt: prompt.systemPrompt,
      replyStyle: prompt.replyStyle,
      forbiddenRule: prompt.forbiddenRule,
      fallbackRule: prompt.fallbackRule,
      status: prompt.status,
      createdAt: prompt.createdAt,
      updatedAt: prompt.updatedAt,
      remark: prompt.remark
    };
  }
}
