import { request } from './http';
import type { PageResult, PromptConfig } from '@/types/api';

export type QueryPromptParams = {
  page: number;
  pageSize: number;
  keyword?: string;
  status?: number;
};

export type SavePromptPayload = {
  promptName: string;
  systemPrompt: string;
  replyStyle: string;
  forbiddenRule: string;
  fallbackRule: string;
  status: number;
  remark?: string;
};

export function getPromptsApi(params: QueryPromptParams) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      searchParams.set(key, String(value));
    }
  });

  return request<PageResult<PromptConfig>>(`/api/prompts?${searchParams.toString()}`);
}

export function createPromptApi(payload: SavePromptPayload) {
  return request<PromptConfig>('/api/prompts', {
    method: 'POST',
    body: payload
  });
}

export function updatePromptApi(id: string, payload: Partial<SavePromptPayload>) {
  return request<PromptConfig>(`/api/prompts/${id}`, {
    method: 'PATCH',
    body: payload
  });
}

export function updatePromptStatusApi(id: string, status: number) {
  return request<PromptConfig>(`/api/prompts/${id}/status`, {
    method: 'PATCH',
    body: { status }
  });
}

export function deletePromptApi(id: string) {
  return request<{ success: boolean }>(`/api/prompts/${id}`, {
    method: 'DELETE'
  });
}
