<template>
  <section class="content-panel">
    <div class="toolbar">
      <el-form :inline="true" :model="query" class="toolbar__form">
        <el-form-item label="关键词">
          <el-input v-model="query.keyword" clearable placeholder="名称 / 厂商 / 模型" />
        </el-form-item>
        <el-form-item v-if="canUseEmbeddingModels" label="用途">
          <el-select v-model="query.modelUsage" clearable placeholder="全部" style="width: 130px">
            <el-option label="聊天" value="chat" />
            <el-option label="向量" value="embedding" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.status" clearable placeholder="全部" style="width: 120px">
            <el-option label="启用" :value="1" />
            <el-option label="禁用" :value="0" />
          </el-select>
        </el-form-item>
        <el-form-item label="默认">
          <el-select v-model="query.isDefault" clearable placeholder="全部" style="width: 120px">
            <el-option label="是" :value="true" />
            <el-option label="否" :value="false" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="loadList">查询</el-button>
          <el-button @click="resetQuery">重置</el-button>
        </el-form-item>
      </el-form>
      <el-button type="primary" @click="openCreateDialog">新增模型</el-button>
    </div>

    <el-table v-loading="loading" :data="items" empty-text="暂无数据">
      <el-table-column prop="configName" label="配置名称" min-width="150" />
      <el-table-column prop="providerName" label="模型厂商" min-width="120" />
      <el-table-column label="用途" width="90">
        <template #default="{ row }: { row: ModelConfig }">
          <el-tag :type="row.modelUsage === 'embedding' ? 'success' : 'primary'">
            {{ row.modelUsage === 'embedding' ? '向量' : '聊天' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="baseUrl" label="Base URL" min-width="220" show-overflow-tooltip />
      <el-table-column prop="modelName" label="Model Name" min-width="150" />
      <el-table-column label="维度" width="80">
        <template #default="{ row }: { row: ModelConfig }">
          {{ row.modelUsage === 'embedding' ? row.embeddingDimension || 1024 : '-' }}
        </template>
      </el-table-column>
      <el-table-column prop="temperature" label="temperature" width="120" />
      <el-table-column prop="maxTokens" label="maxTokens" width="110" />
      <el-table-column label="API Key" width="100">
        <template #default="{ row }: { row: ModelConfig }">
          <el-tag :type="row.hasApiKey ? 'success' : 'info'">
            {{ row.hasApiKey ? '已配置' : '未配置' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="默认" width="90">
        <template #default="{ row }: { row: ModelConfig }">
          <el-tag v-if="row.isDefault" type="warning">默认</el-tag>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="90">
        <template #default="{ row }: { row: ModelConfig }">
          <el-tag :type="row.status === 1 ? 'success' : 'info'">
            {{ row.status === 1 ? '启用' : '禁用' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="280" fixed="right">
        <template #default="{ row }: { row: ModelConfig }">
          <el-button link type="primary" @click="openEditDialog(row)">编辑</el-button>
          <el-button link type="primary" @click="toggleStatus(row)">
            {{ row.status === 1 ? '禁用' : '启用' }}
          </el-button>
          <el-button link type="primary" :disabled="row.isDefault" @click="setDefault(row)">
            设默认
          </el-button>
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

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑模型' : '新增模型'" width="680px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="120px">
        <el-form-item label="配置名称" prop="configName">
          <el-input v-model="form.configName" placeholder="例如：DeepSeek 默认模型" />
        </el-form-item>
        <el-form-item label="模型厂商" prop="providerName">
          <el-input v-model="form.providerName" placeholder="例如：DeepSeek / 火山引擎" />
        </el-form-item>
        <el-form-item label="Provider Type" prop="providerType">
          <el-input v-model="form.providerType" placeholder="openai_compatible" />
        </el-form-item>
        <el-form-item label="模型用途" prop="modelUsage">
          <el-radio-group v-model="form.modelUsage">
            <el-radio-button label="chat">聊天回复</el-radio-button>
            <el-radio-button v-if="canUseEmbeddingModels" label="embedding">向量检索</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="Base URL" prop="baseUrl">
          <el-input v-model="form.baseUrl" placeholder="https://ark.cn-beijing.volces.com/api/v3" />
        </el-form-item>
        <el-form-item label="API Key" prop="apiKey">
          <el-input
            v-model="form.apiKey"
            type="password"
            show-password
            :placeholder="editingId ? '留空则不修改 API Key' : '请输入 API Key'"
          />
        </el-form-item>
        <el-form-item label="Model Name" prop="modelName">
          <el-input v-model="form.modelName" placeholder="例如：doubao-embedding-large / deepseek-chat" />
        </el-form-item>
        <el-form-item v-if="form.modelUsage === 'embedding'" label="向量维度">
          <el-input-number v-model="form.embeddingDimension" :min="0" :step="128" />
        </el-form-item>
        <el-form-item label="temperature" prop="temperature">
          <el-input-number v-model="form.temperature" :min="0" :max="2" :step="0.1" />
        </el-form-item>
        <el-form-item label="maxTokens" prop="maxTokens">
          <el-input-number v-model="form.maxTokens" :min="1" :step="128" />
        </el-form-item>
        <el-form-item label="timeoutMs" prop="timeoutMs">
          <el-input-number v-model="form.timeoutMs" :min="1000" :step="1000" />
        </el-form-item>
        <el-form-item label="是否默认">
          <el-switch v-model="form.isDefault" />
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
  </section>
</template>

<script setup lang="ts">
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus';
import { computed, onMounted, reactive, ref } from 'vue';
import {
  createModelConfigApi,
  deleteModelConfigApi,
  getModelConfigsApi,
  setDefaultModelConfigApi,
  updateModelConfigApi,
  updateModelConfigStatusApi,
  type SaveModelConfigPayload
} from '@/api/model-configs';
import { useAuthStore } from '@/stores/auth';
import type { ModelConfig } from '@/types/api';

const authStore = useAuthStore();
const loading = ref(false);
const saving = ref(false);
const dialogVisible = ref(false);
const editingId = ref('');
const formRef = ref<FormInstance>();
const items = ref<ModelConfig[]>([]);
const total = ref(0);

const query = reactive({
  page: 1,
  pageSize: 20,
  keyword: '',
  modelUsage: '',
  status: undefined as number | undefined,
  isDefault: undefined as boolean | undefined
});

const form = reactive<SaveModelConfigPayload>({
  configName: '',
  providerName: '',
  providerType: 'openai_compatible',
  modelUsage: 'chat',
  baseUrl: '',
  apiKey: '',
  modelName: '',
  embeddingDimension: 0,
  temperature: 0.7,
  maxTokens: 1024,
  timeoutMs: 60000,
  isDefault: false,
  status: 1,
  remark: ''
});

const isEnabled = computed({
  get: () => form.status === 1,
  set: (value: boolean) => {
    form.status = value ? 1 : 0;
  }
});
const canUseEmbeddingModels = computed(() => authStore.isPlatformAdmin || authStore.hasFeature('knowledgeBase'));

const rules: FormRules<typeof form> = {
  configName: [{ required: true, message: '请输入配置名称', trigger: 'blur' }],
  baseUrl: [{ required: true, message: '请输入 Base URL', trigger: 'blur' }],
  modelName: [{ required: true, message: '请输入 Model Name', trigger: 'blur' }]
};

onMounted(() => {
  void loadList();
});

async function loadList() {
  loading.value = true;
  try {
    const result = await getModelConfigsApi({
      ...query,
      modelUsage: canUseEmbeddingModels.value ? query.modelUsage : 'chat'
    });
    items.value = result.items;
    total.value = result.total;
  } finally {
    loading.value = false;
  }
}

function resetQuery() {
  query.page = 1;
  query.keyword = '';
  query.modelUsage = canUseEmbeddingModels.value ? '' : 'chat';
  query.status = undefined;
  query.isDefault = undefined;
  void loadList();
}

function resetForm() {
  editingId.value = '';
  Object.assign(form, {
    configName: '',
    providerName: '',
    providerType: 'openai_compatible',
    modelUsage: 'chat',
    baseUrl: '',
    apiKey: '',
    modelName: '',
    embeddingDimension: 0,
    temperature: 0.7,
    maxTokens: 1024,
    timeoutMs: 60000,
    isDefault: false,
    status: 1,
    remark: ''
  });
}

function openCreateDialog() {
  resetForm();
  dialogVisible.value = true;
}

function openEditDialog(row: ModelConfig) {
  resetForm();
  editingId.value = row.id;
  Object.assign(form, {
    configName: row.configName,
    providerName: row.providerName,
    providerType: row.providerType,
    modelUsage: canUseEmbeddingModels.value ? row.modelUsage : 'chat',
    baseUrl: row.baseUrl,
    apiKey: '',
    modelName: row.modelName,
    embeddingDimension: row.embeddingDimension,
    temperature: row.temperature,
    maxTokens: row.maxTokens,
    timeoutMs: row.timeoutMs,
    isDefault: row.isDefault,
    status: row.status,
    remark: row.remark
  });
  dialogVisible.value = true;
}

async function save() {
  await formRef.value?.validate();
  saving.value = true;
  try {
    const payload = {
      ...form,
      modelUsage: canUseEmbeddingModels.value ? form.modelUsage : 'chat',
      embeddingDimension: canUseEmbeddingModels.value ? form.embeddingDimension : 0
    };
    if (editingId.value && !payload.apiKey) {
      delete payload.apiKey;
    }

    if (editingId.value) {
      await updateModelConfigApi(editingId.value, payload);
    } else {
      await createModelConfigApi(payload);
    }

    ElMessage.success('保存成功');
    dialogVisible.value = false;
    await loadList();
  } finally {
    saving.value = false;
  }
}

async function toggleStatus(row: ModelConfig) {
  await updateModelConfigStatusApi(row.id, row.status === 1 ? 0 : 1);
  ElMessage.success('状态已更新');
  await loadList();
}

async function setDefault(row: ModelConfig) {
  await setDefaultModelConfigApi(row.id);
  ElMessage.success('默认模型已更新');
  await loadList();
}

async function remove(row: ModelConfig) {
  await ElMessageBox.confirm(`确认删除模型配置「${row.configName}」吗？`, '删除确认', {
    type: 'warning'
  });
  await deleteModelConfigApi(row.id);
  ElMessage.success('删除成功');
  await loadList();
}
</script>
