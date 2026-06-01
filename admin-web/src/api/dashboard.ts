import { request } from './http';
import type { DashboardRecentRecord, DashboardSummary } from '@/types/api';

export function getDashboardSummaryApi() {
  return request<DashboardSummary>('/api/dashboard/summary');
}

export function getDashboardRecentRecordsApi() {
  return request<DashboardRecentRecord[]>('/api/dashboard/recent-records');
}
