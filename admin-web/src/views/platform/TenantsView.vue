<template>
  <section class="content-panel">
    <div class="toolbar">
      <el-form :inline="true" :model="query" class="toolbar__form">
        <el-form-item label="关键词">
          <el-input v-model="query.keyword" clearable placeholder="租户名称 / 编码 / 联系人" />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.status" clearable placeholder="全部" style="width: 120px">
            <el-option label="启用" :value="1" />
            <el-option label="禁用" :value="0" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="loadList">查询</el-button>
          <el-button @click="resetQuery">重置</el-button>
        </el-form-item>
      </el-form>
      <el-button type="primary" @click="openCreateDialog">新增租户</el-button>
    </div>

    <el-table v-loading="loading" :data="items" empty-text="暂无租户">
      <el-table-column prop="tenantName" label="租户名称" min-width="150" />
      <el-table-column prop="tenantCode" label="租户编码" width="130" />
      <el-table-column label="套餐" width="130">
        <template #default="{ row }: { row: PlatformTenant }">
          {{ row.plan?.planName || '-' }}
        </template>
      </el-table-column>
      <el-table-column label="允许渠道" min-width="160">
        <template #default="{ row }: { row: PlatformTenant }">
          <el-space wrap>
            <el-tag v-for="type in row.allowedChannelTypes" :key="type" size="small">
              {{ channelTypeLabel(type) }}
            </el-tag>
          </el-space>
        </template>
      </el-table-column>
      <el-table-column label="限流" width="110">
        <template #default="{ row }: { row: PlatformTenant }">
          {{ row.rateLimitPerMinute }}/分钟
        </template>
      </el-table-column>
      <el-table-column label="资源" min-width="190">
        <template #default="{ row }: { row: PlatformTenant }">
          <span>机器人 {{ row.usage.botCount }}</span>
          <span class="tenant-resource">渠道 {{ row.usage.channelCount }}</span>
          <span class="tenant-resource">FAQ {{ row.usage.faqCount }}</span>
        </template>
      </el-table-column>
      <el-table-column label="管理员" min-width="150">
        <template #default="{ row }: { row: PlatformTenant }">
          {{ row.adminUsers.map((item) => item.username).join('、') || '-' }}
        </template>
      </el-table-column>
      <el-table-column label="状态" width="90">
        <template #default="{ row }: { row: PlatformTenant }">
          <el-tag :type="row.status === 1 ? 'success' : 'info'">
            {{ row.status === 1 ? '启用' : '禁用' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="createdAt" label="创建时间" min-width="170" />
      <el-table-column label="操作" width="220" fixed="right">
        <template #default="{ row }: { row: PlatformTenant }">
          <el-button link type="primary" @click="openEditDialog(row)">编辑</el-button>
          <el-button link type="primary" @click="openRecordSummary(row)">回复摘要</el-button>
          <el-button link type="primary" @click="toggleTenant(row)">
            {{ row.status === 1 ? '禁用' : '启用' }}
          </el-button>
        </template>
      </el-table-column>
    </el-table>

    <div class="table-footer">
      <el-pagination
        v-model:current-page="query.page"
        v-model:page-size="query.pageSize"
        :total="total"
        :page-sizes="[10, 20, 50, 100]"
        layout="total, sizes, prev, pager, next"
        @size-change="loadList"
        @current-change="loadList"
      />
    </div>

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑租户' : '新增租户'" width="760px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="120px">
        <el-form-item label="租户名称" prop="tenantName">
          <el-input v-model="form.tenantName" />
        </el-form-item>
        <el-form-item label="租户编码" prop="tenantCode">
          <el-input v-model="form.tenantCode" :disabled="Boolean(editingId)" />
        </el-form-item>
        <el-form-item label="联系人">
          <el-input v-model="form.contactName" />
        </el-form-item>
        <el-form-item label="联系电话">
          <el-input v-model="form.contactPhone" />
        </el-form-item>
        <el-form-item label="联系邮箱">
          <el-input v-model="form.contactEmail" />
        </el-form-item>
        <el-form-item label="套餐" prop="planId">
          <el-select v-model="form.planId" placeholder="请选择套餐">
            <el-option v-for="plan in plans" :key="plan.id" :label="plan.planName" :value="plan.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="允许渠道">
          <el-select v-model="form.allowedChannelTypes" multiple placeholder="请选择渠道">
            <el-option label="网站客服挂件" value="web_widget" />
            <el-option label="微信公众号/服务号" value="wechat" />
          </el-select>
        </el-form-item>
        <el-form-item label="每分钟限流">
          <el-input-number v-model="form.rateLimitPerMinute" :min="0" :step="10" />
        </el-form-item>
        <el-form-item label="新增管理员">
          <el-input v-model="form.adminUsername" placeholder="可选，填写后会新增一个租户管理员账号" />
        </el-form-item>
        <el-form-item label="管理员密码">
          <el-input v-model="form.adminPassword" type="password" show-password placeholder="可选，需和账号同时填写" />
        </el-form-item>
        <el-form-item label="启用状态">
          <el-switch v-model="isEnabled" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" type="textarea" :rows="3" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="summaryVisible" title="回复记录摘要" width="860px">
      <el-table v-loading="summaryLoading" :data="summaryItems" empty-text="暂无回复记录">
        <el-table-column prop="createdAt" label="消息时间" min-width="170" />
        <el-table-column prop="channelName" label="渠道" min-width="120" />
        <el-table-column prop="botName" label="机器人" min-width="120" />
        <el-table-column label="结果" width="90">
          <template #default="{ row }: { row: PlatformChatRecordSummary }">
            <el-tag :type="row.isSuccess ? 'success' : 'danger'">
              {{ row.isSuccess ? '成功' : '失败' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="兜底" width="80">
          <template #default="{ row }: { row: PlatformChatRecordSummary }">
            {{ row.isFallback ? '是' : '否' }}
          </template>
        </el-table-column>
        <el-table-column label="人工" width="80">
          <template #default="{ row }: { row: PlatformChatRecordSummary }">
            {{ row.isNeedHuman ? '是' : '否' }}
          </template>
        </el-table-column>
        <el-table-column prop="errorMessage" label="错误摘要" min-width="220" show-overflow-tooltip />
        <el-table-column prop="latencyMs" label="延迟(ms)" width="100" />
        <el-table-column prop="totalTokens" label="tokens" width="100" />
      </el-table>
    </el-dialog>
  </section>
</template>

<script setup lang="ts">
import { ElMessage, type FormInstance, type FormRules } from 'element-plus';
import { computed, onMounted, reactive, ref } from 'vue';
import {
  createPlatformTenantApi,
  getPlatformPlansApi,
  getPlatformTenantChatSummaryApi,
  getPlatformTenantsApi,
  updatePlatformTenantApi,
  type SavePlatformTenantPayload
} from '@/api/platform';
import type { PlatformChatRecordSummary, PlatformPlan, PlatformTenant } from '@/types/api';

const loading = ref(false);
const saving = ref(false);
const dialogVisible = ref(false);
const summaryVisible = ref(false);
const summaryLoading = ref(false);
const editingId = ref('');
const formRef = ref<FormInstance>();
const items = ref<PlatformTenant[]>([]);
const plans = ref<PlatformPlan[]>([]);
const summaryItems = ref<PlatformChatRecordSummary[]>([]);
const total = ref(0);

const query = reactive({
  page: 1,
  pageSize: 20,
  keyword: '',
  status: undefined as number | undefined
});

const form = reactive<SavePlatformTenantPayload>({
  tenantName: '',
  tenantCode: '',
  contactName: '',
  contactPhone: '',
  contactEmail: '',
  allowedChannelTypes: ['web_widget'],
  rateLimitPerMinute: 60,
  status: 1,
  remark: '',
  planId: '',
  adminUsername: '',
  adminPassword: ''
});

const isEnabled = computed({
  get: () => form.status === 1,
  set: (value: boolean) => {
    form.status = value ? 1 : 0;
  }
});

const rules: FormRules<typeof form> = {
  tenantName: [{ required: true, message: '请输入租户名称', trigger: 'blur' }],
  tenantCode: [{ required: true, message: '请输入租户编码', trigger: 'blur' }],
  planId: [{ required: true, message: '请选择套餐', trigger: 'change' }]
};

onMounted(() => {
  void loadPlans();
  void loadList();
});

async function loadPlans() {
  plans.value = await getPlatformPlansApi();
}

async function loadList() {
  loading.value = true;
  try {
    const result = await getPlatformTenantsApi(query);
    items.value = result.items;
    total.value = result.total;
  } finally {
    loading.value = false;
  }
}

function resetQuery() {
  query.page = 1;
  query.keyword = '';
  query.status = undefined;
  void loadList();
}

function resetForm() {
  editingId.value = '';
  Object.assign(form, {
    tenantName: '',
    tenantCode: '',
    contactName: '',
    contactPhone: '',
    contactEmail: '',
    allowedChannelTypes: ['web_widget'],
    rateLimitPerMinute: 60,
    status: 1,
    remark: '',
    planId: plans.value[0]?.id || '',
    adminUsername: '',
    adminPassword: ''
  });
}

function openCreateDialog() {
  resetForm();
  dialogVisible.value = true;
}

function openEditDialog(row: PlatformTenant) {
  editingId.value = row.id;
  Object.assign(form, {
    tenantName: row.tenantName,
    tenantCode: row.tenantCode,
    contactName: row.contactName,
    contactPhone: row.contactPhone,
    contactEmail: row.contactEmail,
    allowedChannelTypes: [...row.allowedChannelTypes],
    rateLimitPerMinute: row.rateLimitPerMinute,
    status: row.status,
    remark: row.remark,
    planId: row.plan?.id || '',
    adminUsername: '',
    adminPassword: ''
  });
  dialogVisible.value = true;
}

async function save() {
  await formRef.value?.validate();
  saving.value = true;
  try {
    if (editingId.value) {
      await updatePlatformTenantApi(editingId.value, form);
    } else {
      await createPlatformTenantApi(form);
    }
    ElMessage.success('保存成功');
    dialogVisible.value = false;
    await loadList();
  } finally {
    saving.value = false;
  }
}

async function toggleTenant(row: PlatformTenant) {
  await updatePlatformTenantApi(row.id, {
    status: row.status === 1 ? 0 : 1
  });
  ElMessage.success('状态已更新');
  await loadList();
}

async function openRecordSummary(row: PlatformTenant) {
  summaryVisible.value = true;
  summaryLoading.value = true;
  try {
    summaryItems.value = await getPlatformTenantChatSummaryApi(row.id);
  } finally {
    summaryLoading.value = false;
  }
}

function channelTypeLabel(type: string) {
  const labels: Record<string, string> = {
    web_widget: '网站挂件',
    wechat: '微信'
  };

  return labels[type] || type;
}
</script>

<style scoped>
.tenant-resource {
  margin-left: 10px;
}
</style>
