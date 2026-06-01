<template>
  <section class="content-panel">
    <div class="toolbar">
      <el-form :inline="true" :model="query" class="toolbar__form">
        <el-form-item label="关键词">
          <el-input v-model="query.keyword" clearable placeholder="名称 / 描述 / 联系方式" />
        </el-form-item>
        <el-form-item label="回复模式">
          <el-select v-model="query.replyMode" clearable placeholder="全部" style="width: 140px">
            <el-option label="FAQ Chat" value="faq_chat" />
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
      <el-button type="primary" @click="openCreateDialog">新增机器人</el-button>
    </div>

    <el-table v-loading="loading" :data="items" empty-text="暂无数据">
      <el-table-column prop="botName" label="机器人名称" min-width="160" />
      <el-table-column prop="replyMode" label="回复模式" width="120" />
      <el-table-column prop="modelName" label="绑定模型" min-width="150" show-overflow-tooltip />
      <el-table-column prop="promptName" label="绑定提示词" min-width="150" show-overflow-tooltip />
      <el-table-column v-if="canUseKnowledgeBase" label="知识库" min-width="180">
        <template #default="{ row }: { row: BotConfig }">
          <el-space wrap>
            <el-tag v-for="base in row.knowledgeBases" :key="base.id" size="small">
              {{ base.baseName }}
            </el-tag>
            <span v-if="row.knowledgeBases.length === 0">-</span>
          </el-space>
        </template>
      </el-table-column>
      <el-table-column label="AI 回复" width="90">
        <template #default="{ row }: { row: BotConfig }">
          <el-tag :type="row.isAiEnabled ? 'success' : 'info'">
            {{ row.isAiEnabled ? '开启' : '关闭' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="知识不足" width="120">
        <template #default="{ row }: { row: BotConfig }">
          <el-tag :type="row.unknownAnswerMode === 'ai_allowed' ? 'warning' : 'info'">
            {{ row.unknownAnswerMode === 'ai_allowed' ? 'AI 回答' : '转人工' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="90">
        <template #default="{ row }: { row: BotConfig }">
          <el-tag :type="row.status === 1 ? 'success' : 'info'">
            {{ row.status === 1 ? '启用' : '禁用' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="240" fixed="right">
        <template #default="{ row }: { row: BotConfig }">
          <el-button link type="primary" :disabled="row.status !== 1" @click="openTestDialog(row)">
            测试回复
          </el-button>
          <el-button link type="primary" @click="openEditDialog(row)">编辑</el-button>
          <el-button link type="primary" @click="toggleStatus(row)">
            {{ row.status === 1 ? '禁用' : '启用' }}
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

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑机器人' : '新增机器人'" width="760px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="120px">
        <el-form-item label="机器人名称" prop="botName">
          <el-input v-model="form.botName" placeholder="例如：门店售前客服" />
        </el-form-item>
        <el-form-item label="机器人描述">
          <el-input v-model="form.description" type="textarea" :rows="2" />
        </el-form-item>
        <el-form-item label="绑定模型">
          <el-select v-model="form.modelId" clearable filterable placeholder="请选择模型">
            <el-option
              v-for="model in modelOptions"
              :key="model.id"
              :label="model.configName"
              :value="model.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="绑定提示词">
          <el-select v-model="form.promptId" clearable filterable placeholder="请选择提示词">
            <el-option
              v-for="prompt in promptOptions"
              :key="prompt.id"
              :label="prompt.promptName"
              :value="prompt.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item v-if="canUseKnowledgeBase" label="绑定知识库">
          <el-select
            v-model="form.knowledgeBaseIds"
            multiple
            filterable
            collapse-tags
            collapse-tags-tooltip
            placeholder="可选择多个知识库"
          >
            <el-option
              v-for="base in knowledgeBaseOptions"
              :key="base.id"
              :label="base.baseName"
              :value="base.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="回复模式">
          <el-select v-model="form.replyMode">
            <el-option label="FAQ Chat" value="faq_chat" />
          </el-select>
        </el-form-item>
        <el-form-item label="欢迎语">
          <el-input v-model="form.welcomeMessage" type="textarea" :rows="2" />
        </el-form-item>
        <el-form-item label="默认回复">
          <el-input v-model="form.defaultReply" type="textarea" :rows="2" />
        </el-form-item>
        <el-form-item label="人工联系方式">
          <el-input v-model="form.manualContact" placeholder="例如：微信 xxx / 电话 xxx" />
        </el-form-item>
        <el-form-item label="兜底话术">
          <el-input v-model="form.fallbackReply" type="textarea" :rows="3" />
        </el-form-item>
        <el-form-item label="AI 回复">
          <el-switch v-model="form.isAiEnabled" />
        </el-form-item>
        <el-form-item label="知识不足处理">
          <el-switch
            v-model="form.unknownAnswerMode"
            active-text="允许 AI 回答"
            inactive-text="兜底转人工"
            active-value="ai_allowed"
            inactive-value="fallback_only"
          />
        </el-form-item>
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

    <el-dialog v-model="testDialogVisible" title="测试回复" width="760px">
      <el-form :model="testForm" label-width="100px">
        <el-form-item label="机器人">
          <el-input :model-value="testingBot?.botName || ''" disabled />
        </el-form-item>
        <el-form-item label="用户问题">
          <el-input
            v-model="testForm.message"
            type="textarea"
            :rows="4"
            maxlength="4000"
            show-word-limit
            placeholder="输入一条用户会问的问题"
          />
        </el-form-item>
        <el-form-item label="外部用户ID">
          <el-input v-model="testForm.externalUserId" placeholder="可选，默认 test-user" />
        </el-form-item>
      </el-form>

      <div v-if="testResult" class="test-reply">
        <div class="test-reply__meta">
          <el-tag :type="testResult.isFallback ? 'warning' : 'success'">
            {{ testResult.isFallback ? '兜底回复' : '正常回复' }}
          </el-tag>
          <el-tag :type="testResult.needHuman ? 'danger' : 'info'">
            {{ testResult.needHuman ? '需人工介入' : '无需人工' }}
          </el-tag>
          <span>兜底类型：{{ testResult.fallbackType }}</span>
          <span>耗时：{{ testResult.latencyMs }}ms</span>
          <span>记录ID：{{ testResult.recordId }}</span>
        </div>

        <el-alert
          v-if="testResult.errorMessage"
          :title="testResult.errorMessage"
          type="warning"
          show-icon
          :closable="false"
        />

        <div class="test-reply__section">
          <h3>AI 回复</h3>
          <div class="test-reply__answer">{{ testResult.reply }}</div>
        </div>

        <div class="test-reply__section">
          <h3>命中 FAQ</h3>
          <el-table :data="testResult.hitFaqs" size="small" max-height="220" empty-text="未命中 FAQ">
            <el-table-column prop="question" label="问题" min-width="180" show-overflow-tooltip />
            <el-table-column prop="answer" label="答案" min-width="260" show-overflow-tooltip />
            <el-table-column prop="keywordText" label="关键词" min-width="140" show-overflow-tooltip />
            <el-table-column label="命中" width="150">
              <template #default="{ row }: { row: ChatFaqHit }">
                {{ row.matchedBy }} / {{ row.finalScore }}
              </template>
            </el-table-column>
          </el-table>
        </div>

        <el-descriptions :column="3" border size="small">
          <el-descriptions-item label="Prompt Tokens">
            {{ testResult.tokenUsage.promptTokens }}
          </el-descriptions-item>
          <el-descriptions-item label="Completion Tokens">
            {{ testResult.tokenUsage.completionTokens }}
          </el-descriptions-item>
          <el-descriptions-item label="Total Tokens">
            {{ testResult.tokenUsage.totalTokens }}
          </el-descriptions-item>
        </el-descriptions>
      </div>

      <template #footer>
        <el-button @click="testDialogVisible = false">关闭</el-button>
        <el-button type="primary" :loading="testing" @click="sendTestReply">发送测试</el-button>
      </template>
    </el-dialog>
  </section>
</template>

<script setup lang="ts">
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus';
import { computed, onMounted, reactive, ref } from 'vue';
import {
  createBotApi,
  deleteBotApi,
  getBotsApi,
  updateBotApi,
  updateBotStatusApi,
  type SaveBotPayload
} from '@/api/bots';
import { chatReplyApi, type ChatReplyPayload } from '@/api/chat';
import { getKnowledgeBasesApi } from '@/api/knowledge';
import { getModelConfigsApi } from '@/api/model-configs';
import { getPromptsApi } from '@/api/prompts';
import { useAuthStore } from '@/stores/auth';
import type {
  BotConfig,
  ChatFaqHit,
  ChatReplyResult,
  KnowledgeBase,
  ModelConfig,
  PromptConfig
} from '@/types/api';

const authStore = useAuthStore();
const loading = ref(false);
const saving = ref(false);
const testing = ref(false);
const dialogVisible = ref(false);
const testDialogVisible = ref(false);
const editingId = ref('');
const formRef = ref<FormInstance>();
const items = ref<BotConfig[]>([]);
const total = ref(0);
const modelOptions = ref<ModelConfig[]>([]);
const promptOptions = ref<PromptConfig[]>([]);
const knowledgeBaseOptions = ref<KnowledgeBase[]>([]);
const testingBot = ref<BotConfig | null>(null);
const testResult = ref<ChatReplyResult | null>(null);

const query = reactive({
  page: 1,
  pageSize: 20,
  keyword: '',
  replyMode: '',
  status: undefined as number | undefined
});

const form = reactive<SaveBotPayload>({
  botName: '',
  description: '',
  welcomeMessage: '',
  defaultReply: '',
  manualContact: '',
  fallbackReply: '',
  modelId: '',
  promptId: '',
  knowledgeBaseIds: [],
  replyMode: 'faq_chat',
  unknownAnswerMode: 'fallback_only',
  isAiEnabled: true,
  status: 1,
  remark: ''
});

const testForm = reactive<ChatReplyPayload>({
  botId: '',
  externalUserId: 'test-user',
  externalMessageId: '',
  message: ''
});

const isEnabled = computed({
  get: () => form.status === 1,
  set: (value: boolean) => {
    form.status = value ? 1 : 0;
  }
});
const canUseKnowledgeBase = computed(() => authStore.isPlatformAdmin || authStore.hasFeature('knowledgeBase'));

const rules: FormRules<typeof form> = {
  botName: [{ required: true, message: '请输入机器人名称', trigger: 'blur' }]
};

onMounted(() => {
  void loadList();
  void loadOptions();
});

async function loadList() {
  loading.value = true;
  try {
    const result = await getBotsApi(query);
    items.value = result.items;
    total.value = result.total;
  } finally {
    loading.value = false;
  }
}

async function loadOptions() {
  const [models, prompts, bases] = await Promise.all([
    getModelConfigsApi({ page: 1, pageSize: 100, status: 1, modelUsage: 'chat' }),
    getPromptsApi({ page: 1, pageSize: 100, status: 1 }),
    canUseKnowledgeBase.value
      ? getKnowledgeBasesApi({ page: 1, pageSize: 100, status: 1 })
      : Promise.resolve({ items: [], total: 0, page: 1, pageSize: 100 })
  ]);
  modelOptions.value = models.items;
  promptOptions.value = prompts.items;
  knowledgeBaseOptions.value = bases.items;
}

function resetQuery() {
  query.page = 1;
  query.keyword = '';
  query.replyMode = '';
  query.status = undefined;
  void loadList();
}

function resetForm() {
  editingId.value = '';
  Object.assign(form, {
    botName: '',
    description: '',
    welcomeMessage: '',
    defaultReply: '',
    manualContact: '',
    fallbackReply: '',
    modelId: '',
    promptId: '',
    knowledgeBaseIds: [],
    replyMode: 'faq_chat',
    unknownAnswerMode: 'fallback_only',
    isAiEnabled: true,
    status: 1,
    remark: ''
  });
}

function openCreateDialog() {
  resetForm();
  dialogVisible.value = true;
  void loadOptions();
}

function openEditDialog(row: BotConfig) {
  resetForm();
  editingId.value = row.id;
  Object.assign(form, {
    botName: row.botName,
    description: row.description,
    welcomeMessage: row.welcomeMessage,
    defaultReply: row.defaultReply,
    manualContact: row.manualContact,
    fallbackReply: row.fallbackReply,
    modelId: row.modelId,
    promptId: row.promptId,
    knowledgeBaseIds: [...row.knowledgeBaseIds],
    replyMode: row.replyMode,
    unknownAnswerMode: row.unknownAnswerMode || 'fallback_only',
    isAiEnabled: row.isAiEnabled,
    status: row.status,
    remark: row.remark
  });
  dialogVisible.value = true;
  void loadOptions();
}

function openTestDialog(row: BotConfig) {
  testingBot.value = row;
  testResult.value = null;
  Object.assign(testForm, {
    botId: row.id,
    channelId: undefined,
    externalUserId: 'test-user',
    externalMessageId: '',
    message: ''
  });
  testDialogVisible.value = true;
}

async function sendTestReply() {
  const message = testForm.message.trim();
  if (!message) {
    ElMessage.warning('请输入用户问题');
    return;
  }

  testing.value = true;
  try {
    testResult.value = await chatReplyApi({
      ...testForm,
      message
    });
    ElMessage.success('测试回复完成');
  } finally {
    testing.value = false;
  }
}

async function save() {
  await formRef.value?.validate();
  saving.value = true;
  try {
    const payload = {
      ...form,
      modelId: form.modelId || null,
      promptId: form.promptId || null,
      knowledgeBaseIds: canUseKnowledgeBase.value ? form.knowledgeBaseIds : []
    };

    if (editingId.value) {
      await updateBotApi(editingId.value, payload);
    } else {
      await createBotApi(payload);
    }

    ElMessage.success('保存成功');
    dialogVisible.value = false;
    await loadList();
  } finally {
    saving.value = false;
  }
}

async function toggleStatus(row: BotConfig) {
  await updateBotStatusApi(row.id, row.status === 1 ? 0 : 1);
  ElMessage.success('状态已更新');
  await loadList();
}

async function remove(row: BotConfig) {
  await ElMessageBox.confirm(`确认删除机器人「${row.botName}」吗？`, '删除确认', {
    type: 'warning'
  });
  await deleteBotApi(row.id);
  ElMessage.success('删除成功');
  await loadList();
}
</script>

<style scoped>
.test-reply {
  display: grid;
  gap: 16px;
  margin-top: 4px;
  padding-top: 16px;
  border-top: 1px solid var(--el-border-color-lighter);
}

.test-reply__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  align-items: center;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}

.test-reply__section {
  display: grid;
  gap: 8px;
}

.test-reply__section h3 {
  margin: 0;
  color: var(--el-text-color-primary);
  font-size: 14px;
  font-weight: 600;
}

.test-reply__answer {
  min-height: 76px;
  padding: 12px;
  border: 1px solid var(--el-border-color-light);
  border-radius: 6px;
  background: var(--el-fill-color-light);
  color: var(--el-text-color-primary);
  line-height: 1.7;
  white-space: pre-wrap;
}
</style>
