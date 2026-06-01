import { request } from './http';
import type { AuthContext, LoginResult } from '@/types/api';

export function loginApi(payload: { username: string; password: string }) {
  return request<LoginResult>('/api/auth/login', {
    method: 'POST',
    body: payload
  });
}

export function getMeApi() {
  return request<AuthContext>('/api/auth/me');
}
