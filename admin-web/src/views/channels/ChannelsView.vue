<template>
  <section class="content-panel">
    <div class="toolbar">
      <el-form :inline="true" :model="query" class="toolbar__form">
        <el-form-item v-if="authStore.isPlatformAdmin" label="租户">
          <el-select
            v-model="query.tenantId"
            clearable
            filterable
            placeholder="全部租户"
            style="width: 180px"
            @change="handleQueryTenantChange"
          >
            <el-option
              v-for="tenant in tenantOptions"
              :key="tenant.id"
              :label="tenant.tenantName"
              :value="tenant.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="关键词">
          <el-input v-model="query.keyword" clearable placeholder="名称 / 标识 / AppID" />
        </el-form-item>
        <el-form-item label="渠道类型">
          <el-select v-model="query.channelType" clearable placeholder="全部" style="width: 150px">
            <el-option label="微信公众号" value="wechat_official" />
            <el-option label="微信服务号" value="wechat_service" />
            <el-option label="网站挂件" value="web_widget" />
            <el-option label="企业微信" value="wecom" />
          </el-select>
        </el-form-item>
        <el-form-item label="绑定机器人">
          <el-select v-model="query.botId" clearable filterable placeholder="全部" style="width: 180px">
            <el-option v-for="bot in botOptions" :key="bot.id" :label="bot.botName" :value="bot.id" />
          </el-select>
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
      <el-button type="primary" @click="openCreateDialog">新增渠道</el-button>
    </div>

    <el-table v-loading="loading" :data="items" empty-text="暂无数据">
      <el-table-column v-if="authStore.isPlatformAdmin" prop="tenantName" label="所属租户" min-width="150" />
      <el-table-column prop="channelName" label="渠道名称" min-width="150" />
      <el-table-column prop="channelKey" label="渠道标识" min-width="140" />
      <el-table-column label="渠道类型" width="120">
        <template #default="{ row }: { row: ChannelConfig }">
          {{ channelTypeLabel(row.channelType) }}
        </template>
      </el-table-column>
      <el-table-column prop="appId" label="AppID" min-width="160" show-overflow-tooltip />
      <el-table-column prop="botName" label="绑定机器人" min-width="150" show-overflow-tooltip />
      <el-table-column label="密钥" width="170">
        <template #default="{ row }: { row: ChannelConfig }">
          <el-space wrap>
            <el-tag :type="row.hasAppSecret ? 'success' : 'info'" size="small">Secret</el-tag>
            <el-tag :type="row.hasToken ? 'success' : 'info'" size="small">Token</el-tag>
            <el-tag :type="row.hasEncodingAesKey ? 'success' : 'info'" size="small">AES</el-tag>
          </el-space>
        </template>
      </el-table-column>
      <el-table-column prop="callbackUrl" label="回调地址" min-width="260" show-overflow-tooltip />
      <el-table-column label="状态" width="90">
        <template #default="{ row }: { row: ChannelConfig }">
          <el-tag :type="row.status === 1 ? 'success' : 'info'">
            {{ row.status === 1 ? '启用' : '禁用' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="260" fixed="right">
        <template #default="{ row }: { row: ChannelConfig }">
          <el-button link type="primary" @click="openEditDialog(row)">编辑</el-button>
          <el-button link type="primary" @click="toggleStatus(row)">
            {{ row.status === 1 ? '禁用' : '启用' }}
          </el-button>
          <el-button link type="primary" @click="testChannel(row)">测试</el-button>
          <el-button link type="primary" @click="showCallback(row)">回调</el-button>
          <el-button link type="danger" @click="remove(row)">删除</el-button>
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

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑渠道' : '新增渠道'" width="720px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="130px">
        <el-form-item v-if="authStore.isPlatformAdmin" label="所属租户">
          <el-select
            v-model="form.tenantId"
            :disabled="Boolean(editingId)"
            filterable
            placeholder="请选择租户"
            @change="handleFormTenantChange"
          >
            <el-option
              v-for="tenant in tenantOptions"
              :key="tenant.id"
              :label="tenant.tenantName"
              :value="tenant.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="渠道名称" prop="channelName">
          <el-input v-model="form.channelName" placeholder="例如：某某门店服务号" />
        </el-form-item>
        <el-form-item label="渠道标识" prop="channelKey">
          <el-input v-model="form.channelKey" placeholder="例如：store-service-account" />
        </el-form-item>
        <el-form-item label="渠道类型" prop="channelType">
          <el-select v-model="form.channelType">
            <el-option label="微信公众号" value="wechat_official" />
            <el-option label="微信服务号" value="wechat_service" />
            <el-option label="网站挂件" value="web_widget" />
            <el-option label="企业微信" value="wecom" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="!isWidgetChannel" label="AppID">
          <el-input v-model="form.appId" />
        </el-form-item>
        <el-form-item v-if="!isWidgetChannel" label="AppSecret">
          <el-input
            v-model="form.appSecret"
            type="password"
            show-password
            :placeholder="editingId ? '留空则不修改 AppSecret' : '请输入 AppSecret'"
          />
        </el-form-item>
        <el-form-item v-if="!isWidgetChannel" label="Token">
          <el-input
            v-model="form.token"
            type="password"
            show-password
            :placeholder="editingId ? '留空则不修改 Token' : '请输入 Token'"
          />
        </el-form-item>
        <el-form-item v-if="!isWidgetChannel" label="EncodingAESKey">
          <el-input
            v-model="form.encodingAesKey"
            type="password"
            show-password
            :placeholder="editingId ? '留空则不修改 EncodingAESKey' : '请输入 EncodingAESKey'"
          />
        </el-form-item>
        <el-form-item label="绑定机器人">
          <el-select v-model="form.botId" clearable filterable placeholder="请选择机器人">
            <el-option v-for="bot in botOptions" :key="bot.id" :label="bot.botName" :value="bot.id" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="!isWidgetChannel" label="回调地址">
          <el-input v-model="form.callbackUrl" placeholder="留空则自动生成 /api/channels/wechat/:channelKey/callback" />
        </el-form-item>
        <template v-if="isWidgetChannel">
          <el-form-item label="允许域名">
            <el-input
              v-model="allowedOriginsText"
              type="textarea"
              :rows="3"
              placeholder="每行一个域名，例如：https://www.example.com"
            />
          </el-form-item>
          <el-form-item label="挂件标题">
            <el-input v-model="form.widgetTitle" placeholder="默认使用渠道名称" />
          </el-form-item>
          <el-form-item label="挂件主色">
            <el-color-picker v-model="form.widgetPrimaryColor" />
          </el-form-item>
          <el-form-item label="欢迎语">
            <el-input
              v-model="form.widgetWelcomeMessage"
              type="textarea"
              :rows="3"
              maxlength="500"
              show-word-limit
              placeholder="留空则使用机器人欢迎语"
            />
          </el-form-item>
        </template>
        <el-form-item label="启用状态">
          <el-switch v-model="isEnabled" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </section>
</template>

<script setup lang="ts">
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus';
import { computed, onMounted, reactive, ref } from 'vue';
import {
  createChannelApi,
  deleteChannelApi,
  getChannelCallbackUrlApi,
  getChannelsApi,
  testChannelApi,
  updateChannelApi,
  updateChannelStatusApi,
  type SaveChannelPayload
} from '@/api/channels';
import { getBotsApi } from '@/api/bots';
import { getPlatformTenantsApi } from '@/api/platform';
import { useAuthStore } from '@/stores/auth';
import type { BotConfig, ChannelConfig, PlatformTenant } from '@/types/api';

const authStore = useAuthStore();
const loading = ref(false);
const saving = ref(false);
const dialogVisible = ref(false);
const editingId = ref('');
const formRef = ref<FormInstance>();
const items = ref<ChannelConfig[]>([]);
const total = ref(0);
const botOptions = ref<BotConfig[]>([]);
const tenantOptions = ref<PlatformTenant[]>([]);
const allowedOriginsText = ref('');

const query = reactive({
  page: 1,
  pageSize: 20,
  tenantId: '',
  keyword: '',
  channelType: '',
  botId: '',
  status: undefined as number | undefined
});

const form = reactive<SaveChannelPayload>({
  tenantId: '',
  channelName: '',
  channelKey: '',
  channelType: 'wechat_service',
  appId: '',
  appSecret: '',
  token: '',
  encodingAesKey: '',
  botId: '',
  callbackUrl: '',
  allowedOrigins: [],
  widgetTitle: '',
  widgetPrimaryColor: '#2563eb',
  widgetWelcomeMessage: '',
  status: 1,
  remark: ''
});

const isWidgetChannel = computed(() => form.channelType === 'web_widget' || form.channelType === 'website');

const isEnabled = computed({
  get: () => form.status === 1,
  set: (value: boolean) => {
    form.status = value ? 1 : 0;
  }
});

const rules: FormRules<typeof form> = {
  channelName: [{ required: true, message: '请输入渠道名称', trigger: 'blur' }],
  channelKey: [{ required: true, message: '请输入渠道标识', trigger: 'blur' }],
  channelType: [{ required: true, message: '请选择渠道类型', trigger: 'change' }]
};

onMounted(() => {
  void loadTenantOptions();
  void loadList();
  void loadBotOptions();
});

async function loadTenantOptions() {
  if (!authStore.isPlatformAdmin) {
    return;
  }

  const result = await getPlatformTenantsApi({ page: 1, pageSize: 100, status: 1 });
  tenantOptions.value = result.items;
}

async function loadList() {
  loading.value = true;
  try {
    const result = await getChannelsApi(query);
    items.value = result.items;
    total.value = result.total;
  } finally {
    loading.value = false;
  }
}

async function loadBotOptions(tenantId = authStore.isPlatformAdmin ? form.tenantId || query.tenantId : '') {
  if (authStore.isPlatformAdmin && !tenantId) {
    botOptions.value = [];
    return;
  }

  const result = await getBotsApi({ page: 1, pageSize: 100, status: 1, tenantId });
  botOptions.value = result.items;
}

function resetQuery() {
  query.page = 1;
  query.tenantId = '';
  query.keyword = '';
  query.channelType = '';
  query.botId = '';
  query.status = undefined;
  if (authStore.isPlatformAdmin) {
    botOptions.value = [];
  } else {
    void loadBotOptions();
  }
  void loadList();
}

function resetForm() {
  editingId.value = '';
  Object.assign(form, {
    tenantId: '',
    channelName: '',
    channelKey: '',
    channelType: 'wechat_service',
    appId: '',
    appSecret: '',
    token: '',
    encodingAesKey: '',
    botId: '',
    callbackUrl: '',
    allowedOrigins: [],
    widgetTitle: '',
    widgetPrimaryColor: '#2563eb',
    widgetWelcomeMessage: '',
    status: 1,
    remark: ''
  });
  allowedOriginsText.value = '';
}

function openCreateDialog() {
  resetForm();
  form.tenantId = query.tenantId;
  dialogVisible.value = true;
  void loadBotOptions(form.tenantId);
}

function openEditDialog(row: ChannelConfig) {
  resetForm();
  editingId.value = row.id;
  Object.assign(form, {
    tenantId: row.tenantId,
    channelName: row.channelName,
    channelKey: row.channelKey,
    channelType: row.channelType,
    appId: row.appId,
    appSecret: '',
    token: '',
    encodingAesKey: '',
    botId: row.botId,
    callbackUrl: row.callbackUrl,
    allowedOrigins: row.allowedOrigins,
    widgetTitle: row.widgetTitle,
    widgetPrimaryColor: row.widgetPrimaryColor || '#2563eb',
    widgetWelcomeMessage: row.widgetWelcomeMessage,
    status: row.status,
    remark: row.remark
  });
  allowedOriginsText.value = row.allowedOrigins.join('\n');
  dialogVisible.value = true;
  void loadBotOptions(row.tenantId);
}

async function save() {
  await formRef.value?.validate();
  if (authStore.isPlatformAdmin && !form.tenantId) {
    ElMessage.warning('请选择所属租户');
    return;
  }

  saving.value = true;
  try {
    const payload = {
      ...form,
      botId: form.botId || null,
      allowedOrigins: parseAllowedOriginsText(allowedOriginsText.value)
    };
    if (editingId.value) {
      if (!payload.appSecret) delete payload.appSecret;
      if (!payload.token) delete payload.token;
      if (!payload.encodingAesKey) delete payload.encodingAesKey;
      await updateChannelApi(editingId.value, payload);
    } else {
      await createChannelApi(payload);
    }

    ElMessage.success('保存成功');
    dialogVisible.value = false;
    await loadList();
  } finally {
    saving.value = false;
  }
}

function handleQueryTenantChange() {
  query.page = 1;
  query.botId = '';
  void loadBotOptions(query.tenantId);
  void loadList();
}

function handleFormTenantChange() {
  form.botId = '';
  void loadBotOptions(form.tenantId);
}

async function toggleStatus(row: ChannelConfig) {
  await updateChannelStatusApi(row.id, row.status === 1 ? 0 : 1);
  ElMessage.success('状态已更新');
  await loadList();
}

async function testChannel(row: ChannelConfig) {
  const result = await testChannelApi(row.id);
  if (result.success) {
    ElMessage.success('渠道配置检查通过');
    return;
  }

  ElMessage.warning(`缺少配置：${result.missingFields.join('、')}`);
}

async function showCallback(row: ChannelConfig) {
  const result = await getChannelCallbackUrlApi(row.id);
  await ElMessageBox.alert(result.callbackUrl, '回调地址', {
    confirmButtonText: '知道了'
  });
}

async function remove(row: ChannelConfig) {
  await ElMessageBox.confirm(`确认删除渠道「${row.channelName}」吗？`, '删除确认', {
    type: 'warning'
  });
  await deleteChannelApi(row.id);
  ElMessage.success('删除成功');
  await loadList();
}

function channelTypeLabel(value: string) {
  const labels: Record<string, string> = {
    wechat_official: '微信公众号',
    wechat_service: '微信服务号',
    web_widget: '网站挂件',
    website: '网站客服',
    wecom: '企业微信'
  };

  return labels[value] || value;
}

function parseAllowedOriginsText(value: string) {
  return value
    .split(/\r?\n|,/)
    .map((item) => item.trim())
    .filter(Boolean);
}
</script>
