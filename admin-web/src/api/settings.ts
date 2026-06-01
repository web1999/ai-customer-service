import { request } from './http';
import type { SystemSettings } from '@/types/api';

export type SaveSettingsPayload = {
  systemName: string;
  globalManualContact: string;
  globalDefaultFallbackReply: string;
  logRetentionDays: number;
};

export function getSettingsApi() {
  return request<SystemSettings>('/api/settings');
}

export function updateSettingsApi(payload: SaveSettingsPayload) {
  return request<SystemSettings>('/api/settings', {
    method: 'PATCH',
    body: payload
  });
}
