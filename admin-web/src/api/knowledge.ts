import { request } from './http';
import type {
  KnowledgeBase,
  KnowledgeCategory,
  KnowledgeFaq,
  PageResult,
  RebuildFaqEmbeddingsResult
} from '@/types/api';

export type QueryKnowledgeBaseParams = {
  page: number;
  pageSize: number;
  keyword?: string;
  status?: number;
};

export type SaveKnowledgeBasePayload = {
  baseName: string;
  description: string;
  status: number;
  remark?: string;
};

export type SaveKnowledgeCategoryPayload = {
  categoryName: string;
  sortOrder: number;
  status: number;
  remark?: string;
};

export type QueryKnowledgeFaqParams = {
  page: number;
  pageSize: number;
  keyword?: string;
  categoryId?: string;
  status?: number;
};

export type SaveKnowledgeFaqPayload = {
  categoryId?: string | null;
  question: string;
  answer: string;
  keywordText: string;
  sortOrder: number;
  status: number;
  remark?: string;
};

function buildSearchParams(params: Record<string, unknown>) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      searchParams.set(key, String(value));
    }
  });

  return searchParams.toString();
}

export function getKnowledgeBasesApi(params: QueryKnowledgeBaseParams) {
  return request<PageResult<KnowledgeBase>>(`/api/knowledge-bases?${buildSearchParams(params)}`);
}

export function createKnowledgeBaseApi(payload: SaveKnowledgeBasePayload) {
  return request<KnowledgeBase>('/api/knowledge-bases', {
    method: 'POST',
    body: payload
  });
}

export function updateKnowledgeBaseApi(id: string, payload: Partial<SaveKnowledgeBasePayload>) {
  return request<KnowledgeBase>(`/api/knowledge-bases/${id}`, {
    method: 'PATCH',
    body: payload
  });
}

export function updateKnowledgeBaseStatusApi(id: string, status: number) {
  return request<KnowledgeBase>(`/api/knowledge-bases/${id}/status`, {
    method: 'PATCH',
    body: { status }
  });
}

export function deleteKnowledgeBaseApi(id: string) {
  return request<{ success: boolean }>(`/api/knowledge-bases/${id}`, {
    method: 'DELETE'
  });
}

export function getKnowledgeCategoriesApi(baseId: string) {
  return request<KnowledgeCategory[]>(`/api/knowledge-bases/${baseId}/categories`);
}

export function createKnowledgeCategoryApi(baseId: string, payload: SaveKnowledgeCategoryPayload) {
  return request<KnowledgeCategory>(`/api/knowledge-bases/${baseId}/categories`, {
    method: 'POST',
    body: payload
  });
}

export function updateKnowledgeCategoryApi(
  id: string,
  payload: Partial<SaveKnowledgeCategoryPayload>
) {
  return request<KnowledgeCategory>(`/api/knowledge-categories/${id}`, {
    method: 'PATCH',
    body: payload
  });
}

export function updateKnowledgeCategoryStatusApi(id: string, status: number) {
  return request<KnowledgeCategory>(`/api/knowledge-categories/${id}/status`, {
    method: 'PATCH',
    body: { status }
  });
}

export function deleteKnowledgeCategoryApi(id: string) {
  return request<{ success: boolean }>(`/api/knowledge-categories/${id}`, {
    method: 'DELETE'
  });
}

export function getKnowledgeFaqsApi(baseId: string, params: QueryKnowledgeFaqParams) {
  return request<PageResult<KnowledgeFaq>>(
    `/api/knowledge-bases/${baseId}/faqs?${buildSearchParams(params)}`
  );
}

export function rebuildKnowledgeFaqEmbeddingsApi(baseId: string) {
  return request<RebuildFaqEmbeddingsResult>(
    `/api/knowledge-bases/${baseId}/faqs/embeddings/rebuild`,
    {
      method: 'POST'
    }
  );
}

export function createKnowledgeFaqApi(baseId: string, payload: SaveKnowledgeFaqPayload) {
  return request<KnowledgeFaq>(`/api/knowledge-bases/${baseId}/faqs`, {
    method: 'POST',
    body: payload
  });
}

export function updateKnowledgeFaqApi(id: string, payload: Partial<SaveKnowledgeFaqPayload>) {
  return request<KnowledgeFaq>(`/api/knowledge-faqs/${id}`, {
    method: 'PATCH',
    body: payload
  });
}

export function updateKnowledgeFaqStatusApi(id: string, status: number) {
  return request<KnowledgeFaq>(`/api/knowledge-faqs/${id}/status`, {
    method: 'PATCH',
    body: { status }
  });
}

export function deleteKnowledgeFaqApi(id: string) {
  return request<{ success: boolean }>(`/api/knowledge-faqs/${id}`, {
    method: 'DELETE'
  });
}
