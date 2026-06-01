import { request } from './http';
import type { ChannelConfig, ChannelTestResult, PageResult } from '@/types/api';

export type QueryChannelParams = {
  page: number;
  pageSize: number;
  tenantId?: string;
  keyword?: string;
  channelType?: string;
  botId?: string;
  status?: number;
};

export type SaveChannelPayload = {
  tenantId?: string;
  channelName: string;
  channelKey: string;
  channelType: string;
  appId: string;
  appSecret?: string;
  token?: string;
  encodingAesKey?: string;
  botId?: string | null;
  callbackUrl: string;
  allowedOrigins: string[];
  widgetTitle: string;
  widgetPrimaryColor: string;
  widgetWelcomeMessage: string;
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

export function getChannelsApi(params: QueryChannelParams) {
  return request<PageResult<ChannelConfig>>(`/api/channels?${buildSearchParams(params)}`);
}

export function createChannelApi(payload: SaveChannelPayload) {
  return request<ChannelConfig>('/api/channels', {
    method: 'POST',
    body: payload
  });
}

export function updateChannelApi(id: string, payload: Partial<SaveChannelPayload>) {
  return request<ChannelConfig>(`/api/channels/${id}`, {
    method: 'PATCH',
    body: payload
  });
}

export function updateChannelStatusApi(id: string, status: number) {
  return request<ChannelConfig>(`/api/channels/${id}/status`, {
    method: 'PATCH',
    body: { status }
  });
}

export function deleteChannelApi(id: string) {
  return request<{ success: boolean }>(`/api/channels/${id}`, {
    method: 'DELETE'
  });
}

export function testChannelApi(id: string) {
  return request<ChannelTestResult>(`/api/channels/${id}/test`, {
    method: 'POST'
  });
}

export function getChannelCallbackUrlApi(id: string) {
  return request<{ callbackUrl: string }>(`/api/channels/${id}/callback-url`);
}
