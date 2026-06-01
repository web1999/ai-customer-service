<template>
  <section class="content-panel">
    <div class="toolbar">
      <el-form :inline="true" :model="query" class="toolbar__form">
        <el-form-item label="关键词">
          <el-input v-model="query.keyword" clearable placeholder="名称 / 提示词 / 风格" />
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
      <el-button type="primary" @click="openCreateDialog">新增提示词</el-button>
    </div>

    <el-table v-loading="loading" :data="items" empty-text="暂无数据">
      <el-table-column prop="promptName" label="提示词名称" min-width="160" />
      <el-table-column prop="systemPrompt" label="系统提示词" min-width="260" show-overflow-tooltip />
      <el-table-column prop="replyStyle" label="回复风格" min-width="180" show-overflow-tooltip />
      <el-table-column prop="fallbackRule" label="兜底规则" min-width="200" show-overflow-tooltip />
      <el-table-column label="状态" width="90">
        <template #default="{ row }: { row: PromptConfig }">
          <el-tag :type="row.status === 1 ? 'success' : 'info'">
            {{ row.status === 1 ? '启用' : '禁用' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="createdAt" label="创建时间" width="180" />
      <el-table-column label="操作" width="180" fixed="right">
        <template #default="{ row }: { row: PromptConfig }">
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

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑提示词' : '新增提示词'" width="760px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="110px">
        <el-form-item label="提示词名称" prop="promptName">
          <el-input v-model="form.promptName" placeholder="例如：门店售前客服提示词" />
        </el-form-item>
        <el-form-item label="系统提示词" prop="systemPrompt">
          <el-input
            v-model="form.systemPrompt"
            type="textarea"
            :rows="6"
            placeholder="定义客服身份、回答边界、知识库优先级等规则"
          />
        </el-form-item>
        <el-form-item label="回复风格">
          <el-input
            v-model="form.replyStyle"
            type="textarea"
            :rows="3"
            placeholder="例如：简短自然，口语化，不要过度营销"
          />
        </el-form-item>
        <el-form-item label="禁止规则">
          <el-input
            v-model="form.forbiddenRule"
            type="textarea"
            :rows="3"
            placeholder="例如：不要编造价格、退款、合同承诺"
          />
        </el-form-item>
        <el-form-item label="兜底规则">
          <el-input
            v-model="form.fallbackRule"
            type="textarea"
            :rows="3"
            placeholder="例如：无法确认时引导联系人工客服"
          />
        </el-form-item>
        <el-form-item label="启用状态">
          <el-switch v-model="isEnabled" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" type="textarea" :rows="2" />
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
  createPromptApi,
  deletePromptApi,
  getPromptsApi,
  updatePromptApi,
  updatePromptStatusApi,
  type SavePromptPayload
} from '@/api/prompts';
import type { PromptConfig } from '@/types/api';

const loading = ref(false);
const saving = ref(false);
const dialogVisible = ref(false);
const editingId = ref('');
const formRef = ref<FormInstance>();
const items = ref<PromptConfig[]>([]);
const total = ref(0);

const query = reactive({
  page: 1,
  pageSize: 20,
  keyword: '',
  status: undefined as number | undefined
});

const form = reactive<SavePromptPayload>({
  promptName: '',
  systemPrompt: '',
  replyStyle: '',
  forbiddenRule: '',
  fallbackRule: '',
  status: 1,
  remark: ''
});

const isEnabled = computed({
  get: () => form.status === 1,
  set: (value: boolean) => {
    form.status = value ? 1 : 0;
  }
});

const rules: FormRules<typeof form> = {
  promptName: [{ required: true, message: '请输入提示词名称', trigger: 'blur' }],
  systemPrompt: [{ required: true, message: '请输入系统提示词', trigger: 'blur' }]
};

onMounted(() => {
  void loadList();
});

async function loadList() {
  loading.value = true;
  try {
    const result = await getPromptsApi(query);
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
    promptName: '',
    systemPrompt: '',
    replyStyle: '',
    forbiddenRule: '',
    fallbackRule: '',
    status: 1,
    remark: ''
  });
}

function openCreateDialog() {
  resetForm();
  dialogVisible.value = true;
}

function openEditDialog(row: PromptConfig) {
  resetForm();
  editingId.value = row.id;
  Object.assign(form, {
    promptName: row.promptName,
    systemPrompt: row.systemPrompt,
    replyStyle: row.replyStyle,
    forbiddenRule: row.forbiddenRule,
    fallbackRule: row.fallbackRule,
    status: row.status,
    remark: row.remark
  });
  dialogVisible.value = true;
}

async function save() {
  await formRef.value?.validate();
  saving.value = true;
  try {
    if (editingId.value) {
      await updatePromptApi(editingId.value, form);
    } else {
      await createPromptApi(form);
    }

    ElMessage.success('保存成功');
    dialogVisible.value = false;
    await loadList();
  } finally {
    saving.value = false;
  }
}

async function toggleStatus(row: PromptConfig) {
  await updatePromptStatusApi(row.id, row.status === 1 ? 0 : 1);
  ElMessage.success('状态已更新');
  await loadList();
}

async function remove(row: PromptConfig) {
  await ElMessageBox.confirm(`确认删除提示词「${row.promptName}」吗？`, '删除确认', {
    type: 'warning'
  });
  await deletePromptApi(row.id);
  ElMessage.success('删除成功');
  await loadList();
}
</script>
