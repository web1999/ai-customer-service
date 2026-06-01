import { request } from './http';
import type { ChatFaqSearchResult, ChatReplyResult } from '@/types/api';

export type ChatReplyPayload = {
  botId: string;
  channelId?: string;
  externalUserId?: string;
  externalMessageId?: string;
  message: string;
};

export type FaqSearchPayload = {
  botId: string;
  keyword: string;
  topK?: number;
};

export function chatReplyApi(payload: ChatReplyPayload) {
  return request<ChatReplyResult>('/api/chat/reply', {
    method: 'POST',
    body: payload
  });
}

export function faqSearchApi(payload: FaqSearchPayload) {
  return request<ChatFaqSearchResult>('/api/chat/faq-search', {
    method: 'POST',
    body: payload
  });
}
