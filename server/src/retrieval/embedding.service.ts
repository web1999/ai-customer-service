import { BadRequestException, Injectable } from '@nestjs/common';
import { ModelConfig, Prisma } from '@prisma/client';
import { CryptoService } from '../common/utils/crypto.service';
import { PrismaService } from '../database/prisma.service';

export const FAQ_EMBEDDING_DIMENSION = 2048;

type EmbeddingApiResponse = {
  data?:
    | Array<{
        embedding?: number[];
      }>
    | {
        embedding?: number[];
      };
  embedding?: number[];
  error?: {
    message?: string;
  };
};

export type EmbeddingResult = {
  embedding: number[];
  modelId: bigint;
  modelName: string;
  dimension: number;
};

@Injectable()
export class EmbeddingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cryptoService: CryptoService
  ) {}

  async embedText(input: string, tenantId: bigint): Promise<EmbeddingResult | null> {
    const text = input.trim();
    if (!text) {
      return null;
    }

    const model = await this.findEmbeddingModel(tenantId);
    if (!model) {
      return null;
    }

    const embedding = await this.callEmbeddingModel(model, text);
    if (embedding.length !== FAQ_EMBEDDING_DIMENSION) {
      throw new BadRequestException(
        `Embedding 维度必须是 ${FAQ_EMBEDDING_DIMENSION}，当前返回 ${embedding.length}`
      );
    }

    return {
      embedding,
      modelId: model.id,
      modelName: model.modelName,
      dimension: embedding.length
    };
  }

  async refreshFaqEmbedding(faqId: bigint, tenantId: bigint) {
    const faq = await this.prisma.knowledgeFaq.findFirst({
      where: {
        id: faqId,
        tenantId,
        isDeleted: false
      }
    });
    if (!faq) {
      return null;
    }

    const result = await this.embedText(this.buildFaqEmbeddingText(faq), tenantId);
    if (!result) {
      return null;
    }

    await this.saveFaqEmbedding(faq.id, result);
    return result;
  }

  async rebuildBaseFaqEmbeddings(baseId: bigint, tenantId: bigint) {
    const faqs = await this.prisma.knowledgeFaq.findMany({
      where: {
        tenantId,
        baseId,
        isDeleted: false
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }]
    });

    const model = await this.findEmbeddingModel(tenantId);
    if (!model) {
      return {
        total: faqs.length,
        updated: 0,
        failed: 0,
        skipped: faqs.length,
        message: '未配置可用的 embedding 模型'
      };
    }

    let updated = 0;
    let failed = 0;
    const errors: string[] = [];

    for (const faq of faqs) {
      try {
        const embedding = await this.callEmbeddingModel(model, this.buildFaqEmbeddingText(faq));
        if (embedding.length !== FAQ_EMBEDDING_DIMENSION) {
          throw new BadRequestException(
            `Embedding 维度必须是 ${FAQ_EMBEDDING_DIMENSION}，当前返回 ${embedding.length}`
          );
        }
        await this.saveFaqEmbedding(faq.id, {
          embedding,
          modelId: model.id,
          modelName: model.modelName,
          dimension: embedding.length
        });
        updated += 1;
      } catch (error) {
        failed += 1;
        if (errors.length < 5) {
          errors.push(this.sanitizeError(error));
        }
      }
    }

    return {
      total: faqs.length,
      updated,
      failed,
      skipped: 0,
      message: failed > 0 ? errors.join('；') : 'ok'
    };
  }

  private async findEmbeddingModel(tenantId: bigint) {
    const where: Prisma.ModelConfigWhereInput = {
      tenantId,
      isDeleted: false,
      status: 1,
      modelUsage: 'embedding'
    };

    const defaultModel = await this.prisma.modelConfig.findFirst({
      where: {
        ...where,
        isDefault: true
      },
      orderBy: [{ updatedAt: 'desc' }]
    });
    if (defaultModel) {
      return defaultModel;
    }

    return this.prisma.modelConfig.findFirst({
      where,
      orderBy: [{ createdAt: 'desc' }]
    });
  }

  private async callEmbeddingModel(model: ModelConfig, input: string) {
    const apiKey = this.cryptoService.decrypt(model.apiKeyCipher);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), model.timeoutMs);

    try {
      const response = await fetch(this.buildEmbeddingsUrl(model.baseUrl), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(this.buildEmbeddingPayload(model, input)),
        signal: controller.signal
      });

      const responseText = await response.text();
      if (!response.ok) {
        throw new Error(this.buildProviderError(response.status, responseText));
      }

      const data = this.parseEmbeddingResponse(responseText);
      const embedding = this.readEmbedding(data);
      if (!embedding || embedding.length === 0) {
        throw new Error(data.error?.message || 'Embedding 接口未返回向量');
      }

      return embedding;
    } finally {
      clearTimeout(timer);
    }
  }

  private async saveFaqEmbedding(faqId: bigint, result: EmbeddingResult) {
    await this.prisma.$executeRaw`
      UPDATE "t_knowledge_faq"
      SET
        "embedding" = CAST(${this.toVectorText(result.embedding)} AS vector),
        "embedding_model_id" = ${result.modelId},
        "embedding_model_name" = ${result.modelName},
        "embedding_updated_at" = NOW()
      WHERE "id" = ${faqId}
    `;
  }

  private buildFaqEmbeddingText(faq: {
    question: string;
    answer: string;
    keywordText: string;
  }) {
    return [
      `问题：${faq.question}`,
      faq.keywordText ? `关键词：${faq.keywordText}` : '',
      `答案：${faq.answer}`
    ]
      .filter(Boolean)
      .join('\n');
  }

  private parseEmbeddingResponse(responseText: string): EmbeddingApiResponse {
    try {
      return JSON.parse(responseText) as EmbeddingApiResponse;
    } catch {
      throw new Error('Embedding 接口返回非 JSON 响应');
    }
  }

  private readEmbedding(data: EmbeddingApiResponse) {
    if (Array.isArray(data.data)) {
      return data.data[0]?.embedding || data.embedding;
    }

    return data.data?.embedding || data.embedding;
  }

  private buildEmbeddingPayload(model: ModelConfig, input: string) {
    if (this.isMultimodalEmbeddingsUrl(model.baseUrl)) {
      return {
        model: model.modelName,
        input: [
          {
            type: 'text',
            text: input
          }
        ]
      };
    }

    return {
      model: model.modelName,
      input,
      dimensions: model.embeddingDimension || FAQ_EMBEDDING_DIMENSION
    };
  }

  private buildEmbeddingsUrl(baseUrl: string) {
    const url = baseUrl.trim().replace(/\/+$/, '');
    if (!url) {
      throw new Error('Embedding Base URL 为空');
    }
    if (this.isMultimodalEmbeddingsUrl(url)) {
      return url;
    }
    if (url.endsWith('/embeddings')) {
      return url;
    }
    if (url.endsWith('/v1') || url.endsWith('/api/v3')) {
      return `${url}/embeddings`;
    }

    return `${url}/v1/embeddings`;
  }

  private isMultimodalEmbeddingsUrl(baseUrl: string) {
    return baseUrl.trim().replace(/\/+$/, '').endsWith('/embeddings/multimodal');
  }

  private buildProviderError(status: number, responseText: string) {
    const message = responseText.trim().slice(0, 300);
    return message
      ? `Embedding 接口调用失败：HTTP ${status}，${message}`
      : `Embedding 接口调用失败：HTTP ${status}`;
  }

  private toVectorText(values: number[]) {
    return `[${values.map((value) => Number(value).toFixed(8)).join(',')}]`;
  }

  private sanitizeError(error: unknown) {
    const message = error instanceof Error ? error.message : 'Embedding 生成失败';
    return message.replace(/Bearer\s+[^\s]+/gi, 'Bearer ***').slice(0, 300);
  }
}
