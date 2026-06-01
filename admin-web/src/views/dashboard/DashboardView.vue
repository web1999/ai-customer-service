<template>
  <section class="dashboard-view">
    <div class="dashboard-view__hero">
      <div class="dashboard-view__hero-main">
        <span class="dashboard-view__eyebrow">今日服务中枢</span>
        <h2>{{ greeting }}，{{ authStore.user?.displayName || authStore.user?.username || '管理员' }}</h2>
        <p>
          今日已处理 {{ summary.todayMessageCount }} 条消息，AI 完成 {{ summary.todayAiReplyCount }} 次回复。
        </p>
        <div class="dashboard-view__hero-metrics">
          <div>
            <strong>{{ replyRate }}%</strong>
            <span>AI 回复率</span>
          </div>
          <div>
            <strong>{{ fallbackRate }}%</strong>
            <span>兜底率</span>
          </div>
          <div>
            <strong>{{ failureRate }}%</strong>
            <span>失败率</span>
          </div>
        </div>
      </div>

      <aside class="dashboard-view__health">
        <div class="dashboard-view__health-header">
          <span>运行健康度</span>
          <strong>{{ systemHealthLabel }}</strong>
        </div>
        <div class="dashboard-view__health-score">
          <span>{{ systemHealthScore }}</span>
          <small>/100</small>
        </div>
        <div class="dashboard-view__health-track">
          <i :style="{ width: `${systemHealthScore}%` }"></i>
        </div>
        <div class="dashboard-view__health-list">
          <span><i class="dashboard-view__mini-dot"></i> 渠道在线</span>
          <span><i class="dashboard-view__mini-dot dashboard-view__mini-dot--warning"></i> 兜底 {{ summary.todayFallbackCount }}</span>
          <span><i class="dashboard-view__mini-dot dashboard-view__mini-dot--danger"></i> 失败 {{ summary.todayFailedCount }}</span>
        </div>
      </aside>
    </div>

    <div class="dashboard-view__stats">
      <article
        v-for="(item, i) in stats"
        :key="item.label"
        :class="['stat-card', `stat-card--${item.tone}`]"
        :style="{ animationDelay: `${i * 0.08}s` }"
      >
        <div class="stat-card__header">
          <span class="stat-card__label">{{ item.label }}</span>
          <div class="stat-card__trend" :class="`stat-card__trend--${item.trend}`">
            <el-icon><component :is="item.trend === 'up' ? Top : Bottom" /></el-icon>
            <span>{{ item.change }}</span>
          </div>
        </div>
        <div class="stat-card__body">
          <strong class="stat-card__value">{{ item.value }}</strong>
          <span class="stat-card__unit">{{ item.unit }}</span>
        </div>
        <p class="stat-card__meta">{{ item.meta }}</p>
        <svg class="stat-card__sparkline" viewBox="0 0 120 32" preserveAspectRatio="none">
          <defs>
            <linearGradient :id="`spark-grad-${i}`" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" :stop-color="item.sparkColor" stop-opacity="0.25" />
              <stop offset="100%" :stop-color="item.sparkColor" stop-opacity="0.02" />
            </linearGradient>
          </defs>
          <polygon :points="sparkArea(item.sparkline)" :fill="`url(#spark-grad-${i})`" />
          <polyline
            :points="sparkLine(item.sparkline)"
            fill="none"
            :stroke="item.sparkColor"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </article>
    </div>

    <div class="dashboard-view__quick-actions">
      <div class="dashboard-view__section-header">
        <div>
          <h3>运维入口</h3>
          <p>常用配置与排查入口</p>
        </div>
      </div>
      <div class="dashboard-view__actions-grid">
        <router-link
          v-for="action in quickActions"
          :key="action.label"
          :to="action.to"
          class="quick-action-card"
        >
          <div :class="['quick-action-card__icon', `quick-action-card__icon--${action.color}`]">
            <el-icon><component :is="action.icon" /></el-icon>
          </div>
          <div class="quick-action-card__info">
            <span class="quick-action-card__label">{{ action.label }}</span>
            <span class="quick-action-card__desc">{{ action.desc }}</span>
          </div>
          <el-icon class="quick-action-card__arrow"><ArrowRight /></el-icon>
        </router-link>
      </div>
    </div>

    <section class="content-panel">
      <div class="content-panel__header">
        <div>
          <h2>最近对话记录</h2>
          <p class="muted-text">最近 {{ recentRecords.length }} 条服务明细</p>
        </div>
        <el-button link type="primary" @click="$router.push('/conversations')">查看全部</el-button>
      </div>
      <el-table v-loading="loading" :data="recentRecords" empty-text="暂无对话记录">
        <el-table-column label="时间" width="170">
          <template #default="{ row }: { row: DashboardRecentRecord }">
            {{ formatDateTime(row.createdAt) }}
          </template>
        </el-table-column>
        <el-table-column label="来源渠道" width="140" show-overflow-tooltip>
          <template #default="{ row }: { row: DashboardRecentRecord }">
            {{ row.channelName || '-' }}
          </template>
        </el-table-column>
        <el-table-column label="用户 ID" width="170" show-overflow-tooltip>
          <template #default="{ row }: { row: DashboardRecentRecord }">
            {{ row.externalUserId || '-' }}
          </template>
        </el-table-column>
        <el-table-column prop="userQuestion" label="用户问题" min-width="220" show-overflow-tooltip />
        <el-table-column prop="aiReply" label="AI 回复" min-width="260" show-overflow-tooltip />
        <el-table-column label="状态" width="110">
          <template #default="{ row }: { row: DashboardRecentRecord }">
            <el-tag :type="row.isSuccess ? 'success' : 'danger'" size="small">
              {{ row.isSuccess ? '成功' : '失败' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="兜底" width="120">
          <template #default="{ row }: { row: DashboardRecentRecord }">
            <el-tag :type="row.isFallback ? 'warning' : 'info'" size="small">
              {{ row.isFallback ? row.fallbackType : 'none' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="latencyMs" label="耗时(ms)" width="100" />
      </el-table>
    </section>
  </section>
</template>

<script setup lang="ts">
import {
  ArrowRight,
  Bottom,
  Collection,
  Connection,
  Cpu,
  EditPen,
  Top
} from '@element-plus/icons-vue';
import { ElMessage } from 'element-plus';
import { computed, onMounted, reactive, ref } from 'vue';
import { getDashboardRecentRecordsApi, getDashboardSummaryApi } from '@/api/dashboard';
import { useAuthStore } from '@/stores/auth';
import type { DashboardRecentRecord, DashboardSummary } from '@/types/api';

const authStore = useAuthStore();
const loading = ref(false);
const recentRecords = ref<DashboardRecentRecord[]>([]);
const summary = reactive<DashboardSummary>({
  todayMessageCount: 0,
  todayAiReplyCount: 0,
  todayFallbackCount: 0,
  todayFailedCount: 0
});

const hour = new Date().getHours();
const greeting = hour < 12 ? '上午好' : hour < 18 ? '下午好' : '晚上好';
const replyRate = computed(() => percent(summary.todayAiReplyCount, summary.todayMessageCount));
const fallbackRate = computed(() => percent(summary.todayFallbackCount, summary.todayMessageCount));
const failureRate = computed(() => percent(summary.todayFailedCount, summary.todayMessageCount));
const systemHealthScore = computed(() => {
  const score = 100 - fallbackRate.value - failureRate.value * 2;
  return Math.max(0, Math.min(100, Math.round(score)));
});
const systemHealthLabel = computed(() => {
  if (systemHealthScore.value >= 90) {
    return '稳定';
  }
  if (systemHealthScore.value >= 75) {
    return '关注';
  }

  return '告警';
});

const stats = computed(() => [
  {
    label: '今日消息数',
    value: summary.todayMessageCount,
    unit: '条',
    trend: 'up',
    change: '实时入站',
    meta: '所有渠道入站总量',
    tone: 'blue',
    sparkline: [12, 19, 28, 22, 35, 42, 38],
    sparkColor: '#3370FF'
  },
  {
    label: '今日 AI 回复数',
    value: summary.todayAiReplyCount,
    unit: '次',
    trend: 'up',
    change: '成功回复',
    meta: '模型自动完成回复',
    tone: 'green',
    sparkline: [8, 15, 22, 18, 30, 36, 32],
    sparkColor: '#039855'
  },
  {
    label: '今日兜底次数',
    value: summary.todayFallbackCount,
    unit: '次',
    trend: 'down',
    change: '需关注',
    meta: '知识不足或策略兜底',
    tone: 'orange',
    sparkline: [5, 8, 6, 4, 3, 2, 1],
    sparkColor: '#F79009'
  },
  {
    label: '今日失败次数',
    value: summary.todayFailedCount,
    unit: '次',
    trend: 'down',
    change: '技术失败',
    meta: '接口、模型或回调异常',
    tone: 'red',
    sparkline: [3, 2, 4, 1, 2, 1, 0],
    sparkColor: '#F04438'
  }
]);

onMounted(() => {
  void loadDashboard();
});

async function loadDashboard() {
  loading.value = true;
  try {
    const [summaryResult, recentResult] = await Promise.all([
      getDashboardSummaryApi(),
      getDashboardRecentRecordsApi()
    ]);
    Object.assign(summary, summaryResult);
    recentRecords.value = recentResult;
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '首页数据加载失败');
  } finally {
    loading.value = false;
  }
}

function sparkLine(data: number[]): string {
  const max = Math.max(...data);
  return data
    .map((v, i) => `${(i / (data.length - 1)) * 120},${32 - (v / (max || 1)) * 28}`)
    .join(' ');
}

function sparkArea(data: number[]): string {
  const max = Math.max(...data);
  const points = data
    .map((v, i) => `${(i / (data.length - 1)) * 120},${32 - (v / (max || 1)) * 28}`)
    .join(' ');
  return `0,32 ${points} 120,32`;
}

function percent(part: number, total: number) {
  if (!total) {
    return 0;
  }

  return Math.round((part / total) * 100);
}

function formatDateTime(value: string) {
  if (!value) {
    return '-';
  }

  return new Date(value).toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

const quickActions = [
  { label: '知识库管理', desc: '维护 FAQ 知识库', icon: Collection, color: 'blue', to: '/knowledge' },
  { label: '渠道管理', desc: '接入多渠道', icon: Connection, color: 'green', to: '/channels' },
  { label: '模型配置', desc: '管理 AI 模型', icon: Cpu, color: 'purple', to: '/models' },
  { label: '提示词管理', desc: '优化提示词', icon: EditPen, color: 'orange', to: '/prompts' }
];
</script>
