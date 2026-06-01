<template>
  <el-container class="admin-layout">
    <el-aside :class="['admin-layout__aside', { 'admin-layout__aside--collapsed': isCollapsed }]" :width="isCollapsed ? '72px' : '236px'">
      <div class="admin-layout__brand">
        <div class="admin-layout__brand-icon">
          <el-icon><Service /></el-icon>
        </div>
        <div v-show="!isCollapsed" class="admin-layout__brand-copy">
          <span class="admin-layout__brand-title">AI 客服系统</span>
          <span class="admin-layout__brand-subtitle">Service Console</span>
        </div>
      </div>
      <el-menu
        router
        :default-active="activePath"
        :collapse="isCollapsed"
        :collapse-transition="false"
        class="admin-layout__menu"
      >
        <el-menu-item-group v-if="authStore.isPlatformAdmin">
          <template #title>
            <span v-show="!isCollapsed" class="admin-layout__group-label">平台管理</span>
          </template>
          <el-tooltip :disabled="!isCollapsed" content="租户管理" placement="right" :show-after="300">
            <el-menu-item index="/platform/tenants">
              <el-icon><DataBoard /></el-icon>
              <template #title>租户管理</template>
            </el-menu-item>
          </el-tooltip>
          <el-tooltip :disabled="!isCollapsed" content="套餐管理" placement="right" :show-after="300">
            <el-menu-item index="/platform/plans">
              <el-icon><Collection /></el-icon>
              <template #title>套餐管理</template>
            </el-menu-item>
          </el-tooltip>
        </el-menu-item-group>

        <el-menu-item-group v-if="canViewBusiness">
          <template #title>
            <span v-show="!isCollapsed" class="admin-layout__group-label">数据概览</span>
          </template>
          <el-tooltip :disabled="!isCollapsed" content="首页" placement="right" :show-after="300">
            <el-menu-item index="/">
              <el-icon><DataBoard /></el-icon>
              <template #title>首页</template>
            </el-menu-item>
          </el-tooltip>
        </el-menu-item-group>

        <el-menu-item-group v-if="canViewBusiness">
          <template #title>
            <span v-show="!isCollapsed" class="admin-layout__group-label">业务管理</span>
          </template>
          <el-tooltip :disabled="!isCollapsed" content="渠道管理" placement="right" :show-after="300">
            <el-menu-item index="/channels">
              <el-icon><Connection /></el-icon>
              <template #title>渠道管理</template>
            </el-menu-item>
          </el-tooltip>
          <el-tooltip :disabled="!isCollapsed" content="机器人管理" placement="right" :show-after="300">
            <el-menu-item index="/bots">
              <el-icon><Service /></el-icon>
              <template #title>机器人管理</template>
            </el-menu-item>
          </el-tooltip>
          <el-tooltip :disabled="!isCollapsed" content="模型管理" placement="right" :show-after="300">
            <el-menu-item index="/models">
              <el-icon><Cpu /></el-icon>
              <template #title>模型管理</template>
            </el-menu-item>
          </el-tooltip>
          <el-tooltip :disabled="!isCollapsed" content="提示词管理" placement="right" :show-after="300">
            <el-menu-item index="/prompts">
              <el-icon><EditPen /></el-icon>
              <template #title>提示词管理</template>
            </el-menu-item>
          </el-tooltip>
          <el-tooltip v-if="authStore.isPlatformAdmin || authStore.hasFeature('knowledgeBase')" :disabled="!isCollapsed" content="知识库管理" placement="right" :show-after="300">
            <el-menu-item index="/knowledge">
              <el-icon><Collection /></el-icon>
              <template #title>知识库管理</template>
            </el-menu-item>
          </el-tooltip>
          <el-tooltip :disabled="!isCollapsed" content="回复记录" placement="right" :show-after="300">
            <el-menu-item index="/conversations">
              <el-icon><ChatDotRound /></el-icon>
              <template #title>回复记录</template>
            </el-menu-item>
          </el-tooltip>
        </el-menu-item-group>

        <el-menu-item-group v-if="canViewBusiness">
          <template #title>
            <span v-show="!isCollapsed" class="admin-layout__group-label">系统</span>
          </template>
          <el-tooltip :disabled="!isCollapsed" content="系统设置" placement="right" :show-after="300">
            <el-menu-item index="/settings">
              <el-icon><Setting /></el-icon>
              <template #title>系统设置</template>
            </el-menu-item>
          </el-tooltip>
        </el-menu-item-group>
      </el-menu>

      <div class="admin-layout__footer">
        <button class="admin-layout__collapse-btn" @click="toggleCollapse">
          <el-icon>
            <DArrowLeft v-if="!isCollapsed" />
            <DArrowRight v-else />
          </el-icon>
        </button>
      </div>
    </el-aside>

    <el-container>
      <el-header class="admin-layout__header">
        <div class="admin-layout__header-left">
          <span class="admin-layout__header-kicker">{{ pageDescription }}</span>
          <h1>{{ pageTitle }}</h1>
        </div>
        <div class="admin-layout__header-actions">
          <div class="admin-layout__ops-status">
            <span class="status-dot"></span>
            <span>{{ authStore.isPlatformAdmin ? '平台后台' : authStore.tenant?.tenantName || '系统在线' }}</span>
          </div>
          <button class="admin-layout__icon-btn" :title="themeStore.mode === 'dark' ? '切换亮色模式' : '切换暗色模式'" @click="themeStore.toggle($event)">
            <el-icon>
              <Sunny v-if="themeStore.mode === 'dark'" />
              <Moon v-else />
            </el-icon>
          </button>
          <div class="admin-layout__header-divider"></div>
          <el-dropdown trigger="click" @command="handleUserCommand">
            <div class="admin-layout__user-trigger">
              <div class="admin-layout__avatar">
                {{ (authStore.user?.displayName || authStore.user?.username || '管')[0] }}
              </div>
              <span class="admin-layout__username">{{ authStore.user?.displayName || authStore.user?.username || '管理员' }}</span>
              <el-icon class="admin-layout__user-arrow"><ArrowDown /></el-icon>
            </div>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item disabled>
                  <div class="admin-layout__dropdown-info">
                    <strong>{{ authStore.user?.displayName || authStore.user?.username || '管理员' }}</strong>
                    <span>{{ authStore.user?.username || '' }}</span>
                  </div>
                </el-dropdown-item>
                <el-dropdown-item v-if="canViewBusiness" divided command="settings">
                  <el-icon><Setting /></el-icon>系统设置
                </el-dropdown-item>
                <el-dropdown-item command="logout">
                  <el-icon><SwitchButton /></el-icon>退出登录
                </el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </el-header>
      <el-main class="admin-layout__main">
        <router-view />
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup lang="ts">
import {
  ArrowDown,
  ChatDotRound,
  Collection,
  Connection,
  Cpu,
  DArrowLeft,
  DArrowRight,
  DataBoard,
  EditPen,
  Moon,
  Service,
  Setting,
  Sunny,
  SwitchButton
} from '@element-plus/icons-vue';
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { useThemeStore } from '@/stores/theme';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const themeStore = useThemeStore();

const isCollapsed = ref(false);
const canViewBusiness = computed(() => authStore.isPlatformAdmin || authStore.isTenantAdmin);
const activePath = computed(() => route.path);
const pageTitle = computed(() => String(route.meta.title || '首页'));
const pageDescription = computed(() => {
  const descriptions: Record<string, string> = {
    dashboard: '实时运营概览',
    channels: '渠道接入与回调配置',
    bots: '机器人策略与测试',
    models: '模型供应商与能力配置',
    prompts: '提示词版本与状态管理',
    knowledge: 'FAQ 知识库与检索维护',
    conversations: '用户消息与 AI 回复追踪',
    settings: '系统参数与安全配置',
    platformTenants: '客户空间、套餐和接入边界',
    platformPlans: '套餐能力和资源限制'
  };

  return descriptions[String(route.name)] || 'AI 客服管理后台';
});

function toggleCollapse() {
  isCollapsed.value = !isCollapsed.value;
}

function handleLogout() {
  authStore.logout();
  void router.push('/login');
}

function handleUserCommand(cmd: string) {
  if (cmd === 'logout') {
    handleLogout();
  } else if (cmd === 'settings') {
    void router.push('/settings');
  }
}
</script>
