import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TenantAccessService } from '../common/services/tenant-access.service';
import { TenantContextService } from '../common/services/tenant-context.service';
import { JwtPayload } from '../common/types/jwt-payload.type';
import { PrismaService } from '../database/prisma.service';
import { EmbeddingService } from '../retrieval/embedding.service';
import { CreateKnowledgeBaseDto } from './dto/create-knowledge-base.dto';
import { CreateKnowledgeCategoryDto } from './dto/create-knowledge-category.dto';
import { CreateKnowledgeFaqDto } from './dto/create-knowledge-faq.dto';
import { QueryKnowledgeBaseDto } from './dto/query-knowledge-base.dto';
import { QueryKnowledgeFaqDto } from './dto/query-knowledge-faq.dto';
import { UpdateKnowledgeBaseDto } from './dto/update-knowledge-base.dto';
import { UpdateKnowledgeCategoryDto } from './dto/update-knowledge-category.dto';
import { UpdateKnowledgeFaqDto } from './dto/update-knowledge-faq.dto';

@Injectable()
export class KnowledgeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly embeddingService: EmbeddingService,
    private readonly tenantContext: TenantContextService,
    private readonly tenantAccess: TenantAccessService
  ) {}

  async listBases(query: QueryKnowledgeBaseDto, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    await this.assertKnowledgeFeatureIfTenant(tenantId);
    const page = query.page || 1;
    const pageSize = query.pageSize || 20;
    const where = this.buildBaseWhere(query, tenantId);

    const [items, total] = await this.prisma.$transaction([
      this.prisma.knowledgeBase.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      this.prisma.knowledgeBase.count({ where })
    ]);

    const faqCounts = await this.countFaqsByBase(items.map((item) => item.id));

    return {
      items: items.map((item) => this.toSafeBase(item, faqCounts.get(item.id.toString()) || 0)),
      total,
      page,
      pageSize
    };
  }

  async detailBase(idText: string, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    await this.assertKnowledgeFeatureIfTenant(tenantId);
    const id = this.parseId(idText);
    const base = await this.findActiveBase(id, tenantId);
    const faqCount = await this.prisma.knowledgeFaq.count({
      where: { ...(tenantId ? { tenantId } : {}), baseId: id, isDeleted: false }
    });

    return this.toSafeBase(base, faqCount);
  }

  async createBase(dto: CreateKnowledgeBaseDto, user?: JwtPayload) {
    const tenantId = this.tenantContext.requireTenant(user);
    await this.tenantAccess.assertFeature(tenantId, 'knowledgeBase');
    const currentCount = await this.prisma.knowledgeBase.count({
      where: { tenantId, isDeleted: false }
    });
    await this.tenantAccess.assertLimit(tenantId, 'maxKnowledgeBases', currentCount, '知识库');
    const base = await this.prisma.knowledgeBase.create({
      data: {
        tenantId,
        baseName: dto.baseName,
        description: dto.description || '',
        status: dto.status ?? 1,
        remark: dto.remark || ''
      }
    });

    return this.toSafeBase(base, 0);
  }

  async updateBase(idText: string, dto: UpdateKnowledgeBaseDto, user?: JwtPayload) {
    const scopeTenantId = this.tenantContext.resolveTenantScope(user);
    const id = this.parseId(idText);
    const existing = await this.findActiveBase(id, scopeTenantId);
    const tenantId = existing.tenantId;
    await this.tenantAccess.assertFeature(tenantId, 'knowledgeBase');

    const data: Prisma.KnowledgeBaseUpdateInput = {};
    if (dto.baseName !== undefined) data.baseName = dto.baseName;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.remark !== undefined) data.remark = dto.remark;

    const base = await this.prisma.knowledgeBase.update({
      where: { id },
      data
    });
    const faqCount = await this.prisma.knowledgeFaq.count({
      where: { tenantId, baseId: id, isDeleted: false }
    });

    return this.toSafeBase(base, faqCount);
  }

  async updateBaseStatus(idText: string, status: number, user?: JwtPayload) {
    const scopeTenantId = this.tenantContext.resolveTenantScope(user);
    const id = this.parseId(idText);
    const existing = await this.findActiveBase(id, scopeTenantId);
    const tenantId = existing.tenantId;
    await this.tenantAccess.assertFeature(tenantId, 'knowledgeBase');

    const base = await this.prisma.knowledgeBase.update({
      where: { id },
      data: { status }
    });
    const faqCount = await this.prisma.knowledgeFaq.count({
      where: { tenantId, baseId: id, isDeleted: false }
    });

    return this.toSafeBase(base, faqCount);
  }

  async removeBase(idText: string, user?: JwtPayload) {
    const scopeTenantId = this.tenantContext.resolveTenantScope(user);
    const id = this.parseId(idText);
    const existing = await this.findActiveBase(id, scopeTenantId);
    const tenantId = existing.tenantId;
    await this.tenantAccess.assertFeature(tenantId, 'knowledgeBase');

    await this.prisma.$transaction([
      this.prisma.knowledgeFaq.updateMany({
        where: { tenantId, baseId: id, isDeleted: false },
        data: { isDeleted: true }
      }),
      this.prisma.knowledgeCategory.updateMany({
        where: { tenantId, baseId: id, isDeleted: false },
        data: { isDeleted: true }
      }),
      this.prisma.knowledgeBase.update({
        where: { id },
        data: { isDeleted: true }
      })
    ]);

    return { success: true };
  }

  async listCategories(baseIdText: string, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    await this.assertKnowledgeFeatureIfTenant(tenantId);
    const baseId = this.parseId(baseIdText);
    await this.findActiveBase(baseId, tenantId);

    const categories = await this.prisma.knowledgeCategory.findMany({
      where: {
        tenantId,
        baseId,
        isDeleted: false
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }]
    });

    return categories.map((item) => this.toSafeCategory(item));
  }

  async createCategory(baseIdText: string, dto: CreateKnowledgeCategoryDto, user?: JwtPayload) {
    const tenantId = this.tenantContext.requireTenant(user);
    await this.tenantAccess.assertFeature(tenantId, 'knowledgeBase');
    const baseId = this.parseId(baseIdText);
    await this.findActiveBase(baseId, tenantId);

    const category = await this.prisma.knowledgeCategory.create({
      data: {
        tenantId,
        baseId,
        categoryName: dto.categoryName,
        sortOrder: dto.sortOrder ?? 0,
        status: dto.status ?? 1,
        remark: dto.remark || ''
      }
    });

    return this.toSafeCategory(category);
  }

  async updateCategory(idText: string, dto: UpdateKnowledgeCategoryDto, user?: JwtPayload) {
    const scopeTenantId = this.tenantContext.resolveTenantScope(user);
    const id = this.parseId(idText);
    const existing = await this.findActiveCategory(id, scopeTenantId);
    const tenantId = existing.tenantId;
    await this.tenantAccess.assertFeature(tenantId, 'knowledgeBase');

    const data: Prisma.KnowledgeCategoryUpdateInput = {};
    if (dto.categoryName !== undefined) data.categoryName = dto.categoryName;
    if (dto.sortOrder !== undefined) data.sortOrder = dto.sortOrder;
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.remark !== undefined) data.remark = dto.remark;

    const category = await this.prisma.knowledgeCategory.update({
      where: { id },
      data
    });

    return this.toSafeCategory(category);
  }

  async updateCategoryStatus(idText: string, status: number, user?: JwtPayload) {
    const scopeTenantId = this.tenantContext.resolveTenantScope(user);
    const id = this.parseId(idText);
    const existing = await this.findActiveCategory(id, scopeTenantId);
    const tenantId = existing.tenantId;
    await this.tenantAccess.assertFeature(tenantId, 'knowledgeBase');

    const category = await this.prisma.knowledgeCategory.update({
      where: { id },
      data: { status }
    });

    return this.toSafeCategory(category);
  }

  async removeCategory(idText: string, user?: JwtPayload) {
    const scopeTenantId = this.tenantContext.resolveTenantScope(user);
    const id = this.parseId(idText);
    const existing = await this.findActiveCategory(id, scopeTenantId);
    const tenantId = existing.tenantId;
    await this.tenantAccess.assertFeature(tenantId, 'knowledgeBase');

    await this.prisma.$transaction([
      this.prisma.knowledgeFaq.updateMany({
        where: { tenantId, categoryId: id, isDeleted: false },
        data: { categoryId: null }
      }),
      this.prisma.knowledgeCategory.update({
        where: { id },
        data: { isDeleted: true }
      })
    ]);

    return { success: true };
  }

  async listFaqs(baseIdText: string, query: QueryKnowledgeFaqDto, user?: JwtPayload) {
    const tenantId = this.tenantContext.resolveTenantScope(user);
    await this.assertKnowledgeFeatureIfTenant(tenantId);
    const baseId = this.parseId(baseIdText);
    await this.findActiveBase(baseId, tenantId);

    const page = query.page || 1;
    const pageSize = query.pageSize || 20;
    const where = this.buildFaqWhere(baseId, query, tenantId);

    const [items, total] = await this.prisma.$transaction([
      this.prisma.knowledgeFaq.findMany({
        where,
        include: {
          category: true
        },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      this.prisma.knowledgeFaq.count({ where })
    ]);

    return {
      items: items.map((item) => this.toSafeFaq(item)),
      total,
      page,
      pageSize
    };
  }

  async createFaq(baseIdText: string, dto: CreateKnowledgeFaqDto, user?: JwtPayload) {
    const tenantId = this.tenantContext.requireTenant(user);
    await this.tenantAccess.assertFeature(tenantId, 'knowledgeBase');
    const baseId = this.parseId(baseIdText);
    await this.findActiveBase(baseId, tenantId);
    const currentCount = await this.prisma.knowledgeFaq.count({
      where: { tenantId, isDeleted: false }
    });
    await this.tenantAccess.assertLimit(tenantId, 'maxFaqs', currentCount, 'FAQ');
    const categoryId = this.parseOptionalId(dto.categoryId);
    if (categoryId) {
      await this.ensureCategoryInBase(categoryId, baseId, tenantId);
    }

    const faq = await this.prisma.knowledgeFaq.create({
      data: {
        tenantId,
        baseId,
        categoryId,
        question: dto.question,
        answer: dto.answer,
        keywordText: dto.keywordText || '',
        sortOrder: dto.sortOrder ?? 0,
        status: dto.status ?? 1,
        remark: dto.remark || ''
      },
      include: {
        category: true
      }
    });

    await this.tryRefreshFaqEmbedding(faq.id, tenantId);
    return this.toSafeFaq(await this.findFaqForResponse(faq.id, tenantId));
  }

  async updateFaq(idText: string, dto: UpdateKnowledgeFaqDto, user?: JwtPayload) {
    const scopeTenantId = this.tenantContext.resolveTenantScope(user);
    const id = this.parseId(idText);
    const existingFaq = await this.findActiveFaq(id, scopeTenantId);
    const tenantId = existingFaq.tenantId;
    await this.tenantAccess.assertFeature(tenantId, 'knowledgeBase');
    const categoryId =
      dto.categoryId === undefined ? undefined : this.parseOptionalId(dto.categoryId);
    if (categoryId) {
      await this.ensureCategoryInBase(categoryId, existingFaq.baseId, tenantId);
    }

    const data: Prisma.KnowledgeFaqUpdateInput = {};
    if (dto.categoryId !== undefined) {
      data.category = categoryId ? { connect: { id: categoryId } } : { disconnect: true };
    }
    if (dto.question !== undefined) data.question = dto.question;
    if (dto.answer !== undefined) data.answer = dto.answer;
    if (dto.keywordText !== undefined) data.keywordText = dto.keywordText;
    if (dto.sortOrder !== undefined) data.sortOrder = dto.sortOrder;
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.remark !== undefined) data.remark = dto.remark;

    const faq = await this.prisma.knowledgeFaq.update({
      where: { id },
      data,
      include: {
        category: true
      }
    });

    if (
      dto.question !== undefined ||
      dto.answer !== undefined ||
      dto.keywordText !== undefined
    ) {
      await this.tryRefreshFaqEmbedding(faq.id, tenantId);
    }

    return this.toSafeFaq(await this.findFaqForResponse(faq.id, tenantId));
  }

  async rebuildFaqEmbeddings(baseIdText: string, user?: JwtPayload) {
    const scopeTenantId = this.tenantContext.resolveTenantScope(user);
    const baseId = this.parseId(baseIdText);
    const base = await this.findActiveBase(baseId, scopeTenantId);
    const tenantId = base.tenantId;
    await this.tenantAccess.assertFeature(tenantId, 'knowledgeBase');

    return this.embeddingService.rebuildBaseFaqEmbeddings(baseId, tenantId);
  }

  async updateFaqStatus(idText: string, status: number, user?: JwtPayload) {
    const scopeTenantId = this.tenantContext.resolveTenantScope(user);
    const id = this.parseId(idText);
    const existingFaq = await this.findActiveFaq(id, scopeTenantId);
    const tenantId = existingFaq.tenantId;
    await this.tenantAccess.assertFeature(tenantId, 'knowledgeBase');

    const faq = await this.prisma.knowledgeFaq.update({
      where: { id },
      data: { status },
      include: {
        category: true
      }
    });

    return this.toSafeFaq(faq);
  }

  async removeFaq(idText: string, user?: JwtPayload) {
    const scopeTenantId = this.tenantContext.resolveTenantScope(user);
    const id = this.parseId(idText);
    const faq = await this.findActiveFaq(id, scopeTenantId);
    const tenantId = faq.tenantId;
    await this.tenantAccess.assertFeature(tenantId, 'knowledgeBase');

    await this.prisma.knowledgeFaq.update({
      where: { id },
      data: { isDeleted: true }
    });

    return { success: true };
  }

  private buildBaseWhere(
    query: QueryKnowledgeBaseDto,
    tenantId?: bigint
  ): Prisma.KnowledgeBaseWhereInput {
    const where: Prisma.KnowledgeBaseWhereInput = {
      isDeleted: false
    };
    if (tenantId) {
      where.tenantId = tenantId;
    }

    if (query.keyword) {
      where.OR = [
        { baseName: { contains: query.keyword, mode: 'insensitive' } },
        { description: { contains: query.keyword, mode: 'insensitive' } }
      ];
    }

    if (query.status !== undefined) {
      where.status = query.status;
    }

    return where;
  }

  private buildFaqWhere(
    baseId: bigint,
    query: QueryKnowledgeFaqDto,
    tenantId?: bigint
  ): Prisma.KnowledgeFaqWhereInput {
    const where: Prisma.KnowledgeFaqWhereInput = {
      baseId,
      isDeleted: false
    };
    if (tenantId) {
      where.tenantId = tenantId;
    }

    if (query.keyword) {
      where.OR = [
        { question: { contains: query.keyword, mode: 'insensitive' } },
        { answer: { contains: query.keyword, mode: 'insensitive' } },
        { keywordText: { contains: query.keyword, mode: 'insensitive' } }
      ];
    }

    if (query.categoryId !== undefined) {
      where.categoryId = BigInt(query.categoryId);
    }

    if (query.status !== undefined) {
      where.status = query.status;
    }

    return where;
  }

  private async countFaqsByBase(baseIds: bigint[]) {
    const result = new Map<string, number>();
    if (baseIds.length === 0) {
      return result;
    }

    const counts = await this.prisma.knowledgeFaq.groupBy({
      by: ['baseId'],
      where: {
        baseId: { in: baseIds },
        isDeleted: false
      },
      _count: {
        _all: true
      }
    });

    counts.forEach((item) => {
      result.set(item.baseId.toString(), item._count._all);
    });

    return result;
  }

  private async assertKnowledgeFeatureIfTenant(tenantId?: bigint) {
    if (tenantId) {
      await this.tenantAccess.assertFeature(tenantId, 'knowledgeBase');
    }
  }

  private async findActiveBase(id: bigint, tenantId?: bigint) {
    const base = await this.prisma.knowledgeBase.findFirst({
      where: {
        id,
        ...(tenantId ? { tenantId } : {}),
        isDeleted: false
      }
    });

    if (!base) {
      throw new NotFoundException('知识库不存在');
    }

    return base;
  }

  private async findActiveCategory(id: bigint, tenantId?: bigint) {
    const category = await this.prisma.knowledgeCategory.findFirst({
      where: {
        id,
        ...(tenantId ? { tenantId } : {}),
        isDeleted: false
      }
    });

    if (!category) {
      throw new NotFoundException('分类不存在');
    }

    return category;
  }

  private async findActiveFaq(id: bigint, tenantId?: bigint) {
    const faq = await this.prisma.knowledgeFaq.findFirst({
      where: {
        id,
        ...(tenantId ? { tenantId } : {}),
        isDeleted: false
      }
    });

    if (!faq) {
      throw new NotFoundException('FAQ 不存在');
    }

    return faq;
  }

  private async findFaqForResponse(id: bigint, tenantId: bigint) {
    const faq = await this.prisma.knowledgeFaq.findFirst({
      where: {
        id,
        tenantId,
        isDeleted: false
      },
      include: {
        category: true
      }
    });

    if (!faq) {
      throw new NotFoundException('FAQ 不存在');
    }

    return faq;
  }

  private async tryRefreshFaqEmbedding(id: bigint, tenantId: bigint) {
    try {
      await this.embeddingService.refreshFaqEmbedding(id, tenantId);
    } catch {
      return null;
    }
  }

  private async ensureCategoryInBase(categoryId: bigint, baseId: bigint, tenantId: bigint) {
    const category = await this.prisma.knowledgeCategory.findFirst({
      where: {
        id: categoryId,
        tenantId,
        baseId,
        isDeleted: false
      }
    });

    if (!category) {
      throw new BadRequestException('分类不属于当前知识库');
    }
  }

  private parseId(idText: string) {
    if (!/^\d+$/.test(idText)) {
      throw new BadRequestException('ID 格式不正确');
    }

    return BigInt(idText);
  }

  private parseOptionalId(value: bigint | number | string | null | undefined) {
    if (value === null || value === undefined || value === '') {
      return null;
    }

    return this.parseId(String(value));
  }

  private toSafeBase(
    base: {
      id: bigint;
      baseName: string;
      description: string;
      status: number;
      createdAt: Date;
      updatedAt: Date;
      remark: string;
    },
    faqCount: number
  ) {
    return {
      id: base.id.toString(),
      baseName: base.baseName,
      description: base.description,
      faqCount,
      status: base.status,
      createdAt: base.createdAt,
      updatedAt: base.updatedAt,
      remark: base.remark
    };
  }

  private toSafeCategory(category: {
    id: bigint;
    baseId: bigint;
    categoryName: string;
    sortOrder: number;
    status: number;
    createdAt: Date;
    updatedAt: Date;
    remark: string;
  }) {
    return {
      id: category.id.toString(),
      baseId: category.baseId.toString(),
      categoryName: category.categoryName,
      sortOrder: category.sortOrder,
      status: category.status,
      createdAt: category.createdAt,
      updatedAt: category.updatedAt,
      remark: category.remark
    };
  }

  private toSafeFaq(faq: {
    id: bigint;
    baseId: bigint;
    categoryId: bigint | null;
    question: string;
    answer: string;
    keywordText: string;
    embeddingModelName: string;
    embeddingUpdatedAt: Date | null;
    sortOrder: number;
    status: number;
    createdAt: Date;
    updatedAt: Date;
    remark: string;
    category?: { categoryName: string; isDeleted: boolean } | null;
  }) {
    return {
      id: faq.id.toString(),
      baseId: faq.baseId.toString(),
      categoryId: faq.categoryId?.toString() || '',
      categoryName: faq.category && !faq.category.isDeleted ? faq.category.categoryName : '',
      question: faq.question,
      answer: faq.answer,
      keywordText: faq.keywordText,
      hasEmbedding: Boolean(faq.embeddingUpdatedAt),
      embeddingModelName: faq.embeddingModelName,
      embeddingUpdatedAt: faq.embeddingUpdatedAt,
      sortOrder: faq.sortOrder,
      status: faq.status,
      createdAt: faq.createdAt,
      updatedAt: faq.updatedAt,
      remark: faq.remark
    };
  }
}
