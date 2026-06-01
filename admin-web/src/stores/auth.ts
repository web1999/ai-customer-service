import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { getMeApi, loginApi } from '@/api/auth';
import type { AdminUser, PlanAccessInfo, TenantAccessInfo } from '@/types/api';

function readStoredUser() {
  const userText = localStorage.getItem('adminUser');
  if (!userText) {
    return null;
  }

  try {
    return JSON.parse(userText) as AdminUser;
  } catch {
    return null;
  }
}

function readStoredJson<T>(key: string) {
  const text = localStorage.getItem(key);
  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export const useAuthStore = defineStore('auth', () => {
  const token = ref(localStorage.getItem('accessToken') || '');
  const user = ref<AdminUser | null>(readStoredUser());
  const tenant = ref<TenantAccessInfo | null>(readStoredJson<TenantAccessInfo>('adminTenant'));
  const plan = ref<PlanAccessInfo | null>(readStoredJson<PlanAccessInfo>('adminPlan'));
  const profileLoaded = ref(false);
  const isLoggedIn = computed(() => Boolean(token.value));
  const isPlatformAdmin = computed(() => user.value?.userRole === 'platform_admin');
  const isTenantAdmin = computed(() => user.value?.userRole === 'tenant_admin');

  async function login(payload: { username: string; password: string }) {
    const result = await loginApi(payload);
    token.value = result.accessToken;
    user.value = result.user;
    tenant.value = result.tenant;
    plan.value = result.plan;
    localStorage.setItem('accessToken', result.accessToken);
    localStorage.setItem('adminUser', JSON.stringify(result.user));
    writeOptionalJson('adminTenant', result.tenant);
    writeOptionalJson('adminPlan', result.plan);
    profileLoaded.value = true;
  }

  async function fetchMe() {
    const result = await getMeApi();
    user.value = result.user;
    tenant.value = result.tenant;
    plan.value = result.plan;
    localStorage.setItem('adminUser', JSON.stringify(user.value));
    writeOptionalJson('adminTenant', tenant.value);
    writeOptionalJson('adminPlan', plan.value);
    profileLoaded.value = true;
  }

  function logout() {
    token.value = '';
    user.value = null;
    tenant.value = null;
    plan.value = null;
    localStorage.removeItem('accessToken');
    localStorage.removeItem('adminUser');
    localStorage.removeItem('adminTenant');
    localStorage.removeItem('adminPlan');
    profileLoaded.value = false;
  }

  function hasFeature(key: string) {
    return Boolean(plan.value?.features?.[key]);
  }

  function writeOptionalJson(key: string, value: unknown) {
    if (value === null || value === undefined) {
      localStorage.removeItem(key);
      return;
    }
    localStorage.setItem(key, JSON.stringify(value));
  }

  return {
    token,
    user,
    tenant,
    plan,
    profileLoaded,
    isLoggedIn,
    isPlatformAdmin,
    isTenantAdmin,
    hasFeature,
    login,
    fetchMe,
    logout
  };
});
