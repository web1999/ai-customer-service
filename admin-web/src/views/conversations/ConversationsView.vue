<template>
  <section class="content-panel">
    <el-tabs v-model="activeTab">
      <el-tab-pane label="回复记录" name="records">
        <div class="toolbar records-toolbar">
          <el-form :inline="true" :model="recordQuery" class="toolbar__form">
            <el-form-item label="关键词">
              <el-input v-model="recordQuery.keyword" clearable placeholder="用户问题 / 回复 / 用户ID" />
            </el-form-item>
            <el-form-item label="时间">
              <el-date-picker
                v-model="recordDateRange"
                type="daterange"
                value-format="YYYY-MM-DD"
                start-placeholder="开始日期"
                end-placeholder="结束日期"
              />
            </el-form-item>
            <el-form-item label="渠道">
              <el-select v-model="recordQuery.channelId" clearable filterable placeholder="全部" style="width: 150px">
                <el-option v-for="item in channelOptions" :key="item.id" :label="item.channelName" :value="item.id" />
              </el-select>
            </el-form-item>
            <el-form-item label="机器人">
              <el-select v-model="recordQuery.botId" clearable filterable placeholder="全部" style="width: 150px">
                <el-option v-for="item in botOptions" :key="item.id" :label="item.botName" :value="item.id" />
              </el-select>
            </el-form-item>
            <el-form-item label="成功">
              <el-select v-model="recordQuery.isSuccess" clearable placeholder="全部" style="width: 110px">
                <el-option label="成功" :value="true" />
                <el-option label="失败" :value="false" />
              </el-select>
            </el-form-item>
            <el-form-item label="兜底">
              <el-select v-model="recordQuery.isFallback" clearable placeholder="全部" style="width: 110px">
                <el-option label="是" :value="true" />
                <el-option label="否" :value="false" />
              </el-select>
            </el-form-item>
            <el-form-item label="人工">
              <el-select v-model="recordQuery.isNeedHuman" clearable placeholder="全部" style="width: 110px">
                <el-option label="需要" :value="true" />
                <el-option label="不需要" :value="false" />
              </el-select>
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="loadRecords">查询</el-button>
              <el-button @click="resetRecordQuery">重置</el-button>
            </el-form-item>
          </el-form>
        </div>

        <el-table v-loading="recordLoading" :data="records" empty-text="暂无回复记录">
          <el-table-column label="时间" width="170">
            <template #default="{ row }: { row: ChatRecord }">{{ formatDateTime(row.createdAt) }}</template>
          </el-table-column>
          <el-table-column prop="channelName" label="来源渠道" width="130" show-overflow-tooltip />
          <el-table-column prop="botName" label="机器人" width="130" show-overflow-tooltip />
          <el-table-column prop="externalUserId" label="用户 ID" width="150" show-overflow-tooltip />
          <el-table-column prop="userQuestion" label="用户问题" min-width="220" show-overflow-tooltip />
          <el-table-column prop="aiReply" label="AI 回复摘要" min-width="260" show-overflow-tooltip />
          <el-table-column prop="modelName" label="使用模型" width="140" show-overflow-tooltip />
          <el-table-column label="成功" width="80">
            <template #default="{ row }: { row: ChatRecord }">
              <el-tag :type="row.isSuccess ? 'success' : 'danger'" size="small">
                {{ row.isSuccess ? '是' : '否' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="兜底" width="110">
            <template #default="{ row }: { row: ChatRecord }">
              <el-tag :type="row.isFallback ? 'warning' : 'info'" size="small">
                {{ row.fallbackType }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="人工" width="80">
            <template #default="{ row }: { row: ChatRecord }">
              <el-tag :type="row.isNeedHuman ? 'danger' : 'info'" size="small">
                {{ row.isNeedHuman ? '是' : '否' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="latencyMs" label="耗时" width="90" />
          <el-table-column label="操作" width="90" fixed="right">
            <template #default="{ row }: { row: ChatRecord }">
              <el-button link type="primary" @click="openRecordDetail(row.id)">详情</el-button>
            </template>
          </el-table-column>
        </el-table>

        <div class="table-footer">
          <el-pagination
            v-model:current-page="recordQuery.page"
            v-model:page-size="recordQuery.pageSize"
            :total="recordTotal"
            :page-sizes="[10, 20, 50, 100]"
            layout="total, sizes, prev, pager, next"
            @size-change="loadRecords"
            @current-change="loadRecords"
          />
        </div>
      </el-tab-pane>

      <el-tab-pane label="会话列表" name="conversations">
        <div class="toolbar">
          <el-form :inline="true" :model="conversationQuery" class="toolbar__form">
            <el-form-item label="关键词">
              <el-input v-model="conversationQuery.keyword" clearable placeholder="用户ID / 渠道 / 机器人" />
            </el-form-item>
            <el-form-item label="渠道">
              <el-select v-model="conversationQuery.channelId" clearable filterable placeholder="全部" style="width: 160px">
                <el-option v-for="item in channelOptions" :key="item.id" :label="item.channelName" :value="item.id" />
              </el-select>
            </el-form-item>
            <el-form-item label="机器人">
              <el-select v-model="conversationQuery.botId" clearable filterable placeholder="全部" style="width: 160px">
                <el-option v-for="item in botOptions" :key="item.id" :label="item.botName" :value="item.id" />
              </el-select>
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="loadConversations">查询</el-button>
              <el-button @click="resetConversationQuery">重置</el-button>
            </el-form-item>
          </el-form>
        </div>

        <el-table v-loading="conversationLoading" :data="conversations" empty-text="暂无会话">
          <el-table-column label="最近消息" width="170">
            <template #default="{ row }: { row: Conversation }">{{ formatDateTime(row.lastMessageAt) }}</template>
          </el-table-column>
          <el-table-column prop="channelName" label="来源渠道" width="150" show-overflow-tooltip />
          <el-table-column prop="botName" label="机器人" width="150" show-overflow-tooltip />
          <el-table-column prop="externalUserId" label="用户 ID" min-width="180" show-overflow-tooltip />
          <el-table-column prop="messageCount" label="消息数" width="100" />
          <el-table-column label="状态" width="90">
            <template #default="{ row }: { row: Conversation }">
              <el-tag :type="row.status === 1 ? 'success' : 'info'" size="small">
                {{ row.status === 1 ? '正常' : '关闭' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="110" fixed="right">
            <template #default="{ row }: { row: Conversation }">
              <el-button link type="primary" @click="openConversationDetail(row)">查看记录</el-button>
            </template>
          </el-table-column>
        </el-table>

        <div class="table-footer">
          <el-pagination
            v-model:current-page="conversationQuery.page"
            v-model:page-size="conversationQuery.pageSize"
            :total="conversationTotal"
            :page-sizes="[10, 20, 50, 100]"
            layout="total, sizes, prev, pager, next"
            @size-change="loadConversations"
            @current-change="loadConversations"
          />
        </div>
      </el-tab-pane>
    </el-tabs>

    <el-drawer v-model="recordDrawerVisible" title="回复记录详情" size="620px">
      <div v-if="recordDetail" class="detail-stack">
        <el-descriptions :column="1" border>
          <el-descriptions-item label="创建时间">{{ formatDateTime(recordDetail.createdAt) }}</el-descriptions-item>
          <el-descriptions-item label="来源渠道">{{ recordDetail.channelName || '-' }}</el-descriptions-item>
          <el-descriptions-item label="机器人">{{ recordDetail.botName || '-' }}</el-descriptions-item>
          <el-descriptions-item label="模型">{{ recordDetail.modelName || '-' }}</el-descriptions-item>
          <el-descriptions-item label="提示词">{{ recordDetail.promptName || '-' }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            {{ recordDetail.isSuccess ? '成功' : '失败' }} / {{ recordDetail.fallbackType }} /
            {{ recordDetail.isNeedHuman ? '需要人工' : '无需人工' }}
          </el-descriptions-item>
          <el-descriptions-item label="Token">
            {{ recordDetail.promptTokens }} / {{ recordDetail.completionTokens }} /
            {{ recordDetail.totalTokens }}
          </el-descriptions-item>
          <el-descriptions-item label="耗时">{{ recordDetail.latencyMs }}ms</el-descriptions-item>
        </el-descriptions>
        <section class="detail-block">
          <h3>用户问题</h3>
          <p>{{ recordDetail.userQuestion }}</p>
        </section>
        <section class="detail-block">
          <h3>AI 回复</h3>
          <p>{{ recordDetail.aiReply || '-' }}</p>
        </section>
        <section class="detail-block">
          <h3>命中知识</h3>
          <p>{{ recordDetail.hitFaqText || recordDetail.hitFaqQuestion || '-' }}</p>
        </section>
        <section v-if="recordDetail.errorMessage" class="detail-block">
          <h3>错误信息</h3>
          <p>{{ recordDetail.errorMessage }}</p>
        </section>
      </div>
    </el-drawer>

    <el-drawer v-model="conversationDrawerVisible" title="会话记录" size="760px">
      <div v-if="conversationDetail" class="detail-stack">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="来源渠道">{{ conversationDetail.channelName || '-' }}</el-descriptions-item>
          <el-descriptions-item label="机器人">{{ conversationDetail.botName || '-' }}</el-descriptions-item>
          <el-descriptions-item label="用户 ID">{{ conversationDetail.externalUserId }}</el-descriptions-item>
          <el-descriptions-item label="消息数">{{ conversationDetail.messageCount }}</el-descriptions-item>
        </el-descriptions>
        <el-table :data="conversationRecords" size="small" empty-text="暂无记录">
          <el-table-column label="时间" width="150">
            <template #default="{ row }: { row: ChatRecord }">{{ formatDateTime(row.createdAt) }}</template>
          </el-table-column>
          <el-table-column prop="userQuestion" label="用户问题" min-width="200" show-overflow-tooltip />
          <el-table-column prop="aiReply" label="AI 回复" min-width="240" show-overflow-tooltip />
          <el-table-column label="兜底" width="100">
            <template #default="{ row }: { row: ChatRecord }">
              <el-tag :type="row.isFallback ? 'warning' : 'info'" size="small">{{ row.fallbackType }}</el-tag>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </el-drawer>
  </section>
</template>

<script setup lang="ts">
import { ElMessage } from 'element-plus';
import { onMounted, reactive, ref } from 'vue';
import { getBotsApi } from '@/api/bots';
import { getChannelsApi } from '@/api/channels';
import {
  getChatRecordDetailApi,
  getChatRecordsApi,
  getConversationDetailApi,
  getConversationRecordsApi,
  getConversationsApi,
  type QueryChatRecordParams,
  type QueryConversationParams
} from '@/api/conversations';
import type { BotConfig, ChannelConfig, ChatRecord, Conversation } from '@/types/api';

const activeTab = ref('records');
const recordLoading = ref(false);
const conversationLoading = ref(false);
const recordDrawerVisible = ref(false);
const conversationDrawerVisible = ref(false);
const records = ref<ChatRecord[]>([]);
const conversations = ref<Conversation[]>([]);
const conversationRecords = ref<ChatRecord[]>([]);
const recordDetail = ref<ChatRecord | null>(null);
const conversationDetail = ref<Conversation | null>(null);
const recordTotal = ref(0);
const conversationTotal = ref(0);
const channelOptions = ref<ChannelConfig[]>([]);
const botOptions = ref<BotConfig[]>([]);
const recordDateRange = ref<string[]>([]);

const recordQuery = reactive<QueryChatRecordParams>({
  page: 1,
  pageSize: 20,
  keyword: '',
  channelId: '',
  botId: '',
  fallbackType: '',
  isSuccess: undefined,
  isFallback: undefined,
  isNeedHuman: undefined
});

const conversationQuery = reactive<QueryConversationParams>({
  page: 1,
  pageSize: 20,
  keyword: '',
  channelId: '',
  botId: ''
});

onMounted(() => {
  void loadOptions();
  void loadRecords();
  void loadConversations();
});

async function loadOptions() {
  const [channels, bots] = await Promise.all([
    getChannelsApi({ page: 1, pageSize: 100 }),
    getBotsApi({ page: 1, pageSize: 100 })
  ]);
  channelOptions.value = channels.items;
  botOptions.value = bots.items;
}

async function loadRecords() {
  recordLoading.value = true;
  try {
    const result = await getChatRecordsApi(buildRecordQuery());
    records.value = result.items;
    recordTotal.value = result.total;
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '回复记录加载失败');
  } finally {
    recordLoading.value = false;
  }
}

async function loadConversations() {
  conversationLoading.value = true;
  try {
    const result = await getConversationsApi(conversationQuery);
    conversations.value = result.items;
    conversationTotal.value = result.total;
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '会话列表加载失败');
  } finally {
    conversationLoading.value = false;
  }
}

function buildRecordQuery() {
  const [startDate, endDate] = recordDateRange.value;
  return {
    ...recordQuery,
    startDate: startDate ? `${startDate}T00:00:00.000` : undefined,
    endDate: endDate ? `${endDate}T23:59:59.999` : undefined
  };
}

function resetRecordQuery() {
  Object.assign(recordQuery, {
    page: 1,
    pageSize: recordQuery.pageSize,
    keyword: '',
    channelId: '',
    botId: '',
    fallbackType: '',
    isSuccess: undefined,
    isFallback: undefined,
    isNeedHuman: undefined
  });
  recordDateRange.value = [];
  void loadRecords();
}

function resetConversationQuery() {
  Object.assign(conversationQuery, {
    page: 1,
    pageSize: conversationQuery.pageSize,
    keyword: '',
    channelId: '',
    botId: ''
  });
  void loadConversations();
}

async function openRecordDetail(id: string) {
  recordDetail.value = await getChatRecordDetailApi(id);
  recordDrawerVisible.value = true;
}

async function openConversationDetail(row: Conversation) {
  conversationDetail.value = await getConversationDetailApi(row.id);
  const result = await getConversationRecordsApi(row.id, { page: 1, pageSize: 20 });
  conversationRecords.value = result.items;
  conversationDrawerVisible.value = true;
}

function formatDateTime(value: string | null) {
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
</script>

<style scoped>
.records-toolbar {
  align-items: flex-start;
}

.detail-stack {
  display: grid;
  gap: 16px;
}

.detail-block {
  display: grid;
  gap: 8px;
}

.detail-block h3 {
  margin: 0;
  color: var(--el-text-color-primary);
  font-size: 14px;
  font-weight: 600;
}

.detail-block p {
  margin: 0;
  padding: 12px;
  border: 1px solid var(--el-border-color-light);
  border-radius: 6px;
  background: var(--el-fill-color-light);
  color: var(--el-text-color-primary);
  line-height: 1.7;
  white-space: pre-wrap;
}
</style>
