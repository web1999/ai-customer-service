import { request } from './http';
import type { BotConfig, PageResult } from '@/types/api';

export type QueryBotParams = {
  page: number;
  pageSize: number;
  tenantId?: string;
  keyword?: string;
  replyMode?: string;
  status?: number;
};

export type SaveBotPayload = {
  botName: string;
  description: string;
  welcomeMessage: string;
  defaultReply: string;
  manualContact: string;
  fallbackReply: string;
  modelId?: string | null;
  promptId?: string | null;
  knowledgeBaseIds: string[];
  replyMode: string;
  unknownAnswerMode: string;
  isAiEnabled: boolean;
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

export function getBotsApi(params: QueryBotParams) {
  return request<PageResult<BotConfig>>(`/api/bots?${buildSearchParams(params)}`);
}

export function createBotApi(payload: SaveBotPayload) {
  return request<BotConfig>('/api/bots', {
    method: 'POST',
    body: payload
  });
}

export function updateBotApi(id: string, payload: Partial<SaveBotPayload>) {
  return request<BotConfig>(`/api/bots/${id}`, {
    method: 'PATCH',
    body: payload
  });
}

export function updateBotStatusApi(id: string, status: number) {
  return request<BotConfig>(`/api/bots/${id}/status`, {
    method: 'PATCH',
    body: { status }
  });
}

export function deleteBotApi(id: string) {
  return request<{ success: boolean }>(`/api/bots/${id}`, {
    method: 'DELETE'
  });
}
