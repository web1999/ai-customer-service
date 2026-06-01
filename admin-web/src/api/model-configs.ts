import { request } from './http';
import type { ModelConfig, PageResult } from '@/types/api';

export type QueryModelConfigParams = {
  page: number;
  pageSize: number;
  keyword?: string;
  modelUsage?: string;
  status?: number;
  isDefault?: boolean;
};

export type SaveModelConfigPayload = {
  configName: string;
  providerName: string;
  providerType: string;
  modelUsage: string;
  baseUrl: string;
  apiKey?: string;
  modelName: string;
  embeddingDimension: number;
  temperature: number;
  maxTokens: number;
  timeoutMs: number;
  isDefault: boolean;
  status: number;
  remark?: string;
};

export function getModelConfigsApi(params: QueryModelConfigParams) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      searchParams.set(key, String(value));
    }
  });

  return request<PageResult<ModelConfig>>(`/api/model-configs?${searchParams.toString()}`);
}

export function createModelConfigApi(payload: SaveModelConfigPayload) {
  return request<ModelConfig>('/api/model-configs', {
    method: 'POST',
    body: payload
  });
}

export function updateModelConfigApi(id: string, payload: Partial<SaveModelConfigPayload>) {
  return request<ModelConfig>(`/api/model-configs/${id}`, {
    method: 'PATCH',
    body: payload
  });
}

export function updateModelConfigStatusApi(id: string, status: number) {
  return request<ModelConfig>(`/api/model-configs/${id}/status`, {
    method: 'PATCH',
    body: { status }
  });
}

export function setDefaultModelConfigApi(id: string) {
  return request<ModelConfig>(`/api/model-configs/${id}/default`, {
    method: 'PATCH'
  });
}

export function deleteModelConfigApi(id: string) {
  return request<{ success: boolean }>(`/api/model-configs/${id}`, {
    method: 'DELETE'
  });
}
