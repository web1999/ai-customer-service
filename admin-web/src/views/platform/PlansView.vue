<template>
  <section class="content-panel">
    <div class="toolbar">
      <div class="toolbar__title">
        <strong>套餐能力</strong>
        <span>第一阶段只维护 AI 基础版和知识库版</span>
      </div>
      <el-button type="primary" :disabled="!editingPlan" @click="save">保存当前套餐</el-button>
    </div>

    <el-table v-loading="loading" :data="plans" empty-text="暂无套餐" @row-click="selectPlan">
      <el-table-column prop="planName" label="套餐名称" min-width="150" />
      <el-table-column prop="planCode" label="套餐编码" width="150" />
      <el-table-column label="知识库" width="90">
        <template #default="{ row }: { row: PlatformPlan }">
          <el-tag :type="row.features.knowledgeBase ? 'success' : 'info'">
            {{ row.features.knowledgeBase ? '支持' : '不支持' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="机器人/渠道" width="130">
        <template #default="{ row }: { row: PlatformPlan }">
          {{ row.limits.maxBots }} / {{ row.limits.maxChannels }}
        </template>
      </el-table-column>
      <el-table-column label="知识库/FAQ" width="140">
        <template #default="{ row }: { row: PlatformPlan }">
          {{ row.limits.maxKnowledgeBases }} / {{ row.limits.maxFaqs }}
        </template>
      </el-table-column>
      <el-table-column label="保留天数" width="100">
        <template #default="{ row }: { row: PlatformPlan }">
          {{ row.limits.retentionDays }}
        </template>
      </el-table-column>
      <el-table-column label="状态" width="90">
        <template #default="{ row }: { row: PlatformPlan }">
          <el-tag :type="row.status === 1 ? 'success' : 'info'">
            {{ row.status === 1 ? '启用' : '禁用' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="updatedAt" label="更新时间" min-width="170" />
      <el-table-column label="操作" width="90" fixed="right">
        <template #default="{ row }: { row: PlatformPlan }">
          <el-button link type="primary" @click.stop="selectPlan(row)">编辑</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-empty v-if="!editingPlan" description="请选择一个套餐进行编辑" />

    <el-form v-else :model="form" label-width="150px" class="plan-editor">
      <el-divider content-position="left">{{ editingPlan.planName }}</el-divider>
      <el-form-item label="套餐名称">
        <el-input v-model="form.planName" />
      </el-form-item>
      <el-form-item label="功能能力">
        <el-checkbox-group v-model="enabledFeatures">
          <el-checkbox label="aiBasicReply">AI 基础回复</el-checkbox>
          <el-checkbox label="knowledgeBase">知识库问答</el-checkbox>
          <el-checkbox label="webWidgetChannel">网站挂件</el-checkbox>
          <el-checkbox label="wechatChannel">微信公众号/服务号</el-checkbox>
          <el-checkbox label="customModelConfig">租户自定义模型</el-checkbox>
        </el-checkbox-group>
      </el-form-item>
      <el-form-item label="管理员账号数">
        <el-input-number v-model="form.limits.maxAdminUsers" :min="0" />
      </el-form-item>
      <el-form-item label="机器人数量">
        <el-input-number v-model="form.limits.maxBots" :min="0" />
      </el-form-item>
      <el-form-item label="渠道数量">
        <el-input-number v-model="form.limits.maxChannels" :min="0" />
      </el-form-item>
      <el-form-item label="知识库数量">
        <el-input-number v-model="form.limits.maxKnowledgeBases" :min="0" />
      </el-form-item>
      <el-form-item label="FAQ 总条数">
        <el-input-number v-model="form.limits.maxFaqs" :min="0" :step="100" />
      </el-form-item>
      <el-form-item label="记录保留天数">
        <el-input-number v-model="form.limits.retentionDays" :min="1" />
      </el-form-item>
      <el-form-item label="启用状态">
        <el-switch v-model="isEnabled" />
      </el-form-item>
      <el-form-item label="备注">
        <el-input v-model="form.remark" type="textarea" :rows="3" />
      </el-form-item>
    </el-form>
  </section>
</template>

<script setup lang="ts">
import { ElMessage } from 'element-plus';
import { computed, onMounted, reactive, ref } from 'vue';
import { getPlatformPlansApi, updatePlatformPlanApi } from '@/api/platform';
import type { PlatformPlan } from '@/types/api';

const featureKeys = [
  'aiBasicReply',
  'knowledgeBase',
  'webWidgetChannel',
  'wechatChannel',
  'customModelConfig'
];

const loading = ref(false);
const saving = ref(false);
const plans = ref<PlatformPlan[]>([]);
const editingPlan = ref<PlatformPlan | null>(null);

const form = reactive({
  planName: '',
  features: {
    aiBasicReply: true,
    knowledgeBase: false,
    webWidgetChannel: true,
    wechatChannel: false,
    customModelConfig: true
  } as Record<string, boolean>,
  limits: {
    maxAdminUsers: 1,
    maxBots: 1,
    maxChannels: 1,
    maxKnowledgeBases: 0,
    maxFaqs: 0,
    retentionDays: 30
  } as Record<string, number>,
  status: 1,
  remark: ''
});

const enabledFeatures = computed({
  get: () => featureKeys.filter((key) => form.features[key]),
  set: (values: string[]) => {
    featureKeys.forEach((key) => {
      form.features[key] = values.includes(key);
    });
  }
});

const isEnabled = computed({
  get: () => form.status === 1,
  set: (value: boolean) => {
    form.status = value ? 1 : 0;
  }
});

onMounted(() => {
  void loadPlans();
});

async function loadPlans() {
  loading.value = true;
  try {
    plans.value = await getPlatformPlansApi();
    if (!editingPlan.value && plans.value[0]) {
      selectPlan(plans.value[0]);
    }
  } finally {
    loading.value = false;
  }
}

function selectPlan(plan: PlatformPlan) {
  editingPlan.value = plan;
  Object.assign(form, {
    planName: plan.planName,
    features: { ...form.features, ...plan.features },
    limits: { ...form.limits, ...plan.limits },
    status: plan.status,
    remark: plan.remark
  });
}

async function save() {
  if (!editingPlan.value || saving.value) {
    return;
  }

  saving.value = true;
  try {
    await updatePlatformPlanApi(editingPlan.value.id, {
      planName: form.planName,
      features: form.features,
      limits: form.limits,
      status: form.status,
      remark: form.remark
    });
    ElMessage.success('套餐已保存');
    await loadPlans();
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
.toolbar__title {
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: var(--color-muted);
}

.toolbar__title strong {
  color: var(--color-ink);
  font-size: 16px;
}

.plan-editor {
  max-width: 760px;
  padding-top: 18px;
}
</style>
