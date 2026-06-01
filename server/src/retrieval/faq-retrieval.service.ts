import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { EmbeddingService } from './embedding.service';

const KEYWORD_CANDIDATE_THRESHOLD = 0.08;
const VECTOR_ACCEPT_THRESHOLD = 0.62;
const KEYWORD_ACCEPT_THRESHOLD = 0.85;
const FINAL_ACCEPT_THRESHOLD = 0.3;

type RetrievalRow = {
  id: bigint;
  baseId: bigint;
  question: string;
  answer: string;
  keywordText: string;
  sortOrder: number;
  keywordScore?: number | string | null;
  vectorScore?: number | string | null;
};

export type FaqRetrievalHit = {
  id: bigint;
  baseId: bigint;
  question: string;
  answer: string;
  keywordText: string;
  sortOrder: number;
  keywordScore: number;
  vectorScore: number;
  finalScore: number;
  matchedBy: 'keyword' | 'vector' | 'hybrid';
};

@Injectable()
export class FaqRetrievalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly embeddingService: EmbeddingService
  ) {}

  async searchByBaseIds(params: {
    tenantId: bigint;
    baseIds: bigint[];
    query: string;
    topK?: number;
  }): Promise<FaqRetrievalHit[]> {
    const query = params.query.trim();
    const baseIds = [...new Set(params.baseIds.map((item) => item.toString()))].map((item) =>
      BigInt(item)
    );
    if (!query || baseIds.length === 0) {
      return [];
    }

    const topK = params.topK || 5;
    const candidateLimit = Math.max(topK * 4, 12);
    const [keywordResult, vectorResult] = await Promise.allSettled([
      this.keywordSearch(baseIds, query, candidateLimit),
      this.vectorSearch(params.tenantId, baseIds, query, candidateLimit)
    ]);
    const keywordRows = this.readSearchRows(keywordResult, 'keyword');
    const vectorRows = this.readSearchRows(vectorResult, 'vector');

    return this.mergeResults(keywordRows, vectorRows)
      .filter(
        (item) =>
          item.finalScore >= FINAL_ACCEPT_THRESHOLD ||
          item.keywordScore >= KEYWORD_ACCEPT_THRESHOLD ||
          item.vectorScore >= VECTOR_ACCEPT_THRESHOLD
      )
      .slice(0, topK);
  }

  private async keywordSearch(baseIds: bigint[], query: string, limit: number) {
    return this.prisma.$queryRaw<RetrievalRow[]>(Prisma.sql`
      SELECT
        "id",
        "base_id" AS "baseId",
        "question",
        "answer",
        "keyword_text" AS "keywordText",
        "sort_order" AS "sortOrder",
        GREATEST(
          CASE
            WHEN "keyword_text" ILIKE '%' || ${query} || '%' THEN 1.0
            ELSE similarity("keyword_text", ${query}) * 1.0
          END,
          CASE
            WHEN "question" ILIKE '%' || ${query} || '%' THEN 0.9
            ELSE similarity("question", ${query}) * 0.9
          END,
          CASE
            WHEN "answer" ILIKE '%' || ${query} || '%' THEN 0.45
            ELSE similarity("answer", ${query}) * 0.45
          END
        ) AS "keywordScore"
      FROM "t_knowledge_faq"
      WHERE
        "base_id" IN (${Prisma.join(baseIds)})
        AND "status" = 1
        AND "is_deleted" = false
        AND (
          "keyword_text" ILIKE '%' || ${query} || '%'
          OR "question" ILIKE '%' || ${query} || '%'
          OR "answer" ILIKE '%' || ${query} || '%'
          OR similarity("keyword_text", ${query}) >= ${KEYWORD_CANDIDATE_THRESHOLD}
          OR similarity("question", ${query}) >= ${KEYWORD_CANDIDATE_THRESHOLD}
          OR similarity("answer", ${query}) >= ${KEYWORD_CANDIDATE_THRESHOLD}
        )
      ORDER BY "keywordScore" DESC, "sort_order" ASC, "created_at" DESC
      LIMIT ${limit}
    `);
  }

  private async vectorSearch(tenantId: bigint, baseIds: bigint[], query: string, limit: number) {
    const embedding = await this.embeddingService.embedText(query, tenantId);
    if (!embedding) {
      return [];
    }

    const vectorText = this.toVectorText(embedding.embedding);
    return this.prisma.$queryRaw<RetrievalRow[]>(Prisma.sql`
      SELECT
        "id",
        "base_id" AS "baseId",
        "question",
        "answer",
        "keyword_text" AS "keywordText",
        "sort_order" AS "sortOrder",
        1 - ("embedding" <=> CAST(${vectorText} AS vector)) AS "vectorScore"
      FROM "t_knowledge_faq"
      WHERE
        "base_id" IN (${Prisma.join(baseIds)})
        AND "status" = 1
        AND "is_deleted" = false
        AND "embedding" IS NOT NULL
      ORDER BY "embedding" <=> CAST(${vectorText} AS vector), "sort_order" ASC
      LIMIT ${limit}
    `);
  }

  private mergeResults(keywordRows: RetrievalRow[], vectorRows: RetrievalRow[]) {
    const items = new Map<string, FaqRetrievalHit>();

    keywordRows.forEach((row) => {
      const item = this.ensureHit(items, row);
      item.keywordScore = Math.max(item.keywordScore, this.clampScore(row.keywordScore));
    });

    vectorRows.forEach((row) => {
      const item = this.ensureHit(items, row);
      item.vectorScore = Math.max(item.vectorScore, this.clampScore(row.vectorScore));
    });

    return [...items.values()]
      .map((item) => this.scoreHit(item))
      .sort((a, b) => {
        if (b.finalScore !== a.finalScore) {
          return b.finalScore - a.finalScore;
        }
        return a.sortOrder - b.sortOrder;
      });
  }

  private ensureHit(items: Map<string, FaqRetrievalHit>, row: RetrievalRow) {
    const id = row.id.toString();
    const existing = items.get(id);
    if (existing) {
      return existing;
    }

    const created: FaqRetrievalHit = {
      id: row.id,
      baseId: row.baseId,
      question: row.question,
      answer: row.answer,
      keywordText: row.keywordText,
      sortOrder: row.sortOrder,
      keywordScore: 0,
      vectorScore: 0,
      finalScore: 0,
      matchedBy: 'keyword'
    };
    items.set(id, created);

    return created;
  }

  private scoreHit(item: FaqRetrievalHit) {
    const sortBoost = Math.max(0, 0.03 - Math.min(item.sortOrder, 100) * 0.0002);
    const finalScore = this.clampScore(item.keywordScore * 0.45 + item.vectorScore * 0.55 + sortBoost);

    return {
      ...item,
      finalScore,
      matchedBy: this.buildMatchedBy(item.keywordScore, item.vectorScore)
    };
  }

  private buildMatchedBy(keywordScore: number, vectorScore: number): FaqRetrievalHit['matchedBy'] {
    if (keywordScore > 0 && vectorScore > 0) {
      return 'hybrid';
    }
    if (vectorScore > 0) {
      return 'vector';
    }
    return 'keyword';
  }

  private clampScore(value: unknown) {
    const score = Number(value || 0);
    if (!Number.isFinite(score)) {
      return 0;
    }

    return Math.max(0, Math.min(1, score));
  }

  private toVectorText(values: number[]) {
    return `[${values.map((value) => Number(value).toFixed(8)).join(',')}]`;
  }

  private readSearchRows(result: PromiseSettledResult<RetrievalRow[]>, searchType: string) {
    if (result.status === 'fulfilled') {
      return result.value;
    }

    console.error(
      `[FaqRetrievalService] ${searchType} search failed:`,
      this.sanitizeError(result.reason)
    );
    return [];
  }

  private sanitizeError(error: unknown) {
    const message = error instanceof Error ? error.message : 'FAQ 检索失败';
    return message.replace(/Bearer\s+[^\s]+/gi, 'Bearer ***').slice(0, 500);
  }
}
