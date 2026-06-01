import { request } from './http';
import type { ChatRecord, Conversation, PageResult } from '@/types/api';

export type QueryChatRecordParams = {
  page: number;
  pageSize: number;
  keyword?: string;
  channelId?: string;
  botId?: string;
  isSuccess?: boolean;
  isFallback?: boolean;
  fallbackType?: string;
  isNeedHuman?: boolean;
  startDate?: string;
  endDate?: string;
};

export type QueryConversationParams = {
  page: number;
  pageSize: number;
  keyword?: string;
  channelId?: string;
  botId?: string;
  status?: number;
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

export function getChatRecordsApi(params: QueryChatRecordParams) {
  return request<PageResult<ChatRecord>>(`/api/chat-records?${buildSearchParams(params)}`);
}

export function getChatRecordDetailApi(id: string) {
  return request<ChatRecord>(`/api/chat-records/${id}`);
}

export function getConversationsApi(params: QueryConversationParams) {
  return request<PageResult<Conversation>>(`/api/conversations?${buildSearchParams(params)}`);
}

export function getConversationDetailApi(id: string) {
  return request<Conversation>(`/api/conversations/${id}`);
}

export function getConversationRecordsApi(id: string, params: QueryChatRecordParams) {
  return request<PageResult<ChatRecord>>(
    `/api/conversations/${id}/records?${buildSearchParams(params)}`
  );
}
