import { request } from './http';
import type {
  PageResult,
  PlatformChatRecordSummary,
  PlatformPlan,
  PlatformTenant
} from '@/types/api';

export type QueryPlatformTenantsParams = {
  page: number;
  pageSize: number;
  keyword?: string;
  status?: number;
};

export type SavePlatformTenantPayload = {
  tenantName?: string;
  tenantCode?: string;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  allowedChannelTypes?: string[];
  rateLimitPerMinute?: number;
  status?: number;
  remark?: string;
  planId?: string;
  planCode?: string;
  expiredAt?: string | null;
  adminUsername?: string;
  adminPassword?: string;
};

export type SavePlatformPlanPayload = {
  planName?: string;
  features?: Record<string, boolean>;
  limits?: Record<string, number>;
  status?: number;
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

export function getPlatformTenantsApi(params: QueryPlatformTenantsParams) {
  return request<PageResult<PlatformTenant>>(`/api/platform/tenants?${buildSearchParams(params)}`);
}

export function getPlatformTenantApi(id: string) {
  return request<PlatformTenant>(`/api/platform/tenants/${id}`);
}

export function createPlatformTenantApi(payload: SavePlatformTenantPayload) {
  return request<PlatformTenant>('/api/platform/tenants', {
    method: 'POST',
    body: payload
  });
}

export function updatePlatformTenantApi(id: string, payload: SavePlatformTenantPayload) {
  return request<PlatformTenant>(`/api/platform/tenants/${id}`, {
    method: 'PATCH',
    body: payload
  });
}

export function getPlatformPlansApi() {
  return request<PlatformPlan[]>('/api/platform/plans');
}

export function updatePlatformPlanApi(id: string, payload: SavePlatformPlanPayload) {
  return request<PlatformPlan>(`/api/platform/plans/${id}`, {
    method: 'PATCH',
    body: payload
  });
}

export function getPlatformTenantChatSummaryApi(id: string) {
  return request<PlatformChatRecordSummary[]>(`/api/platform/tenants/${id}/chat-records/summary`);
}
