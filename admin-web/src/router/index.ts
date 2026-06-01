import { createRouter, createWebHistory } from 'vue-router';
import AdminLayout from '@/layouts/AdminLayout.vue';
import LoginView from '@/views/login/LoginView.vue';
import BotsView from '@/views/bots/BotsView.vue';
import ChannelsView from '@/views/channels/ChannelsView.vue';
import DashboardView from '@/views/dashboard/DashboardView.vue';
import KnowledgeView from '@/views/knowledge/KnowledgeView.vue';
import ModelConfigsView from '@/views/models/ModelConfigsView.vue';
import PlatformPlansView from '@/views/platform/PlansView.vue';
import PlatformTenantsView from '@/views/platform/TenantsView.vue';
import PromptsView from '@/views/prompts/PromptsView.vue';
import ConversationsView from '@/views/conversations/ConversationsView.vue';
import SettingsView from '@/views/settings/SettingsView.vue';
import { useAuthStore } from '@/stores/auth';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: LoginView
    },
    {
      path: '/',
      component: AdminLayout,
      children: [
        {
          path: 'platform/tenants',
          name: 'platformTenants',
          component: PlatformTenantsView,
          meta: { title: '租户管理', requiredRole: 'platform_admin' }
        },
        {
          path: 'platform/plans',
          name: 'platformPlans',
          component: PlatformPlansView,
          meta: { title: '套餐管理', requiredRole: 'platform_admin' }
        },
        {
          path: '',
          name: 'dashboard',
          component: DashboardView,
          meta: { title: '首页', requiredRole: 'tenant_admin' }
        },
        {
          path: 'channels',
          name: 'channels',
          component: ChannelsView,
          meta: { title: '渠道管理', requiredRole: 'tenant_admin' }
        },
        {
          path: 'bots',
          name: 'bots',
          component: BotsView,
          meta: { title: '机器人管理', requiredRole: 'tenant_admin' }
        },
        {
          path: 'models',
          name: 'models',
          component: ModelConfigsView,
          meta: { title: '模型管理', requiredRole: 'tenant_admin' }
        },
        {
          path: 'prompts',
          name: 'prompts',
          component: PromptsView,
          meta: { title: '提示词管理', requiredRole: 'tenant_admin' }
        },
        {
          path: 'knowledge',
          name: 'knowledge',
          component: KnowledgeView,
          meta: { title: '知识库管理', requiredRole: 'tenant_admin', feature: 'knowledgeBase' }
        },
        {
          path: 'conversations',
          name: 'conversations',
          component: ConversationsView,
          meta: { title: '回复记录', requiredRole: 'tenant_admin' }
        },
        {
          path: 'settings',
          name: 'settings',
          component: SettingsView,
          meta: { title: '系统设置', requiredRole: 'tenant_admin' }
        }
      ]
    }
  ]
});

router.beforeEach(async (to) => {
  const authStore = useAuthStore();
  const token = authStore.token;

  if (to.path !== '/login' && token && !authStore.profileLoaded) {
    try {
      await authStore.fetchMe();
    } catch {
      authStore.logout();
      return '/login';
    }
  }

  const user = authStore.user;
  const plan = authStore.plan;

  if (to.path !== '/login' && !token) {
    return '/login';
  }

  if (to.path !== '/login' && token && !user?.userRole) {
    authStore.logout();
    return '/login';
  }

  if (to.path === '/login' && token) {
    return user?.userRole === 'platform_admin' ? '/platform/tenants' : '/';
  }

  if (
    token &&
    to.meta.requiredRole === 'platform_admin' &&
    user?.userRole !== 'platform_admin'
  ) {
    return '/';
  }

  if (
    token &&
    to.meta.requiredRole === 'tenant_admin' &&
    user?.userRole !== 'tenant_admin' &&
    user?.userRole !== 'platform_admin'
  ) {
    return '/';
  }

  if (
    token &&
    user?.userRole !== 'platform_admin' &&
    to.meta.feature &&
    !plan?.features?.[String(to.meta.feature)]
  ) {
    return '/';
  }

  return true;
});
