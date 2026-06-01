<template>
  <section class="knowledge-page">
    <section class="content-panel knowledge-page__bases">
      <div class="content-panel__header">
        <h2>知识库</h2>
        <el-button type="primary" @click="openBaseCreateDialog">新增</el-button>
      </div>

      <el-form :model="baseQuery" class="knowledge-search">
        <el-form-item>
          <el-input v-model="baseQuery.keyword" clearable placeholder="搜索知识库" @keyup.enter="loadBases" />
        </el-form-item>
        <el-form-item>
          <el-select v-model="baseQuery.status" clearable placeholder="状态">
            <el-option label="启用" :value="1" />
            <el-option label="禁用" :value="0" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="loadBases">查询</el-button>
          <el-button @click="resetBaseQuery">重置</el-button>
        </el-form-item>
      </el-form>

      <el-table
        v-loading="baseLoading"
        :data="bases"
        highlight-current-row
        empty-text="暂无知识库"
        @current-change="handleBaseSelect"
      >
        <el-table-column prop="baseName" label="名称" min-width="140" />
        <el-table-column prop="faqCount" label="FAQ" width="70" />
        <el-table-column label="状态" width="76">
          <template #default="{ row }: { row: KnowledgeBase }">
            <el-tag :type="row.status === 1 ? 'success' : 'info'">
              {{ row.status === 1 ? '启用' : '禁用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }: { row: KnowledgeBase }">
            <el-button link type="primary" @click.stop="openBaseEditDialog(row)">编辑</el-button>
            <el-button link type="danger" @click.stop="removeBase(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="table-footer">
        <el-pagination
          v-model:current-page="baseQuery.page"
          v-model:page-size="baseQuery.pageSize"
          small
          :total="baseTotal"
          layout="prev, pager, next"
          @current-change="loadBases"
        />
      </div>
    </section>

    <section class="content-panel knowledge-page__detail">
      <template v-if="selectedBase">
        <div class="content-panel__header">
          <div>
            <h2>{{ selectedBase.baseName }}</h2>
            <p class="muted-text">{{ selectedBase.description || '暂无描述' }}</p>
          </div>
          <el-button
            :type="selectedBase.status === 1 ? 'warning' : 'success'"
            @click="toggleBaseStatus(selectedBase)"
          >
            {{ selectedBase.status === 1 ? '禁用知识库' : '启用知识库' }}
          </el-button>
        </div>

        <el-tabs v-model="activeTab">
          <el-tab-pane label="FAQ" name="faqs">
            <div class="toolbar">
              <el-form :inline="true" :model="faqQuery" class="toolbar__form">
                <el-form-item label="关键词">
                  <el-input v-model="faqQuery.keyword" clearable placeholder="问题 / 答案 / 关键词" />
                </el-form-item>
                <el-form-item label="分类">
                  <el-select v-model="faqQuery.categoryId" clearable placeholder="全部" style="width: 150px">
                    <el-option
                      v-for="category in categories"
                      :key="category.id"
                      :label="category.categoryName"
                      :value="category.id"
                    />
                  </el-select>
                </el-form-item>
                <el-form-item label="状态">
                  <el-select v-model="faqQuery.status" clearable placeholder="全部" style="width: 120px">
                    <el-option label="启用" :value="1" />
                    <el-option label="禁用" :value="0" />
                  </el-select>
                </el-form-item>
                <el-form-item>
                  <el-button type="primary" @click="loadFaqs">查询</el-button>
                  <el-button @click="resetFaqQuery">重置</el-button>
                </el-form-item>
              </el-form>
              <el-space>
                <el-button :loading="embeddingRebuilding" @click="rebuildFaqEmbeddings">重建向量</el-button>
                <el-button type="primary" @click="openFaqCreateDialog">新增 FAQ</el-button>
              </el-space>
            </div>

            <el-table v-loading="faqLoading" :data="faqs" empty-text="暂无 FAQ">
              <el-table-column prop="categoryName" label="分类" width="120" />
              <el-table-column prop="question" label="问题" min-width="220" show-overflow-tooltip />
              <el-table-column prop="answer" label="答案" min-width="260" show-overflow-tooltip />
              <el-table-column prop="keywordText" label="关键词" min-width="160" show-overflow-tooltip />
              <el-table-column label="向量" width="120">
                <template #default="{ row }: { row: KnowledgeFaq }">
                  <el-tooltip
                    :disabled="!row.hasEmbedding"
                    :content="`${row.embeddingModelName || '-'} / ${formatDateTime(row.embeddingUpdatedAt)}`"
                  >
                    <el-tag :type="row.hasEmbedding ? 'success' : 'info'">
                      {{ row.hasEmbedding ? '已生成' : '未生成' }}
                    </el-tag>
                  </el-tooltip>
                </template>
              </el-table-column>
              <el-table-column prop="sortOrder" label="排序" width="80" />
              <el-table-column label="状态" width="90">
                <template #default="{ row }: { row: KnowledgeFaq }">
                  <el-tag :type="row.status === 1 ? 'success' : 'info'">
                    {{ row.status === 1 ? '启用' : '禁用' }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column label="操作" width="190" fixed="right">
                <template #default="{ row }: { row: KnowledgeFaq }">
                  <el-button link type="primary" @click="openFaqEditDialog(row)">编辑</el-button>
                  <el-button link type="primary" @click="toggleFaqStatus(row)">
                    {{ row.status === 1 ? '禁用' : '启用' }}
                  </el-button>
                  <el-button link type="danger" @click="removeFaq(row)">删除</el-button>
                </template>
              </el-table-column>
            </el-table>

            <div class="table-footer">
              <el-pagination
                v-model:current-page="faqQuery.page"
                v-model:page-size="faqQuery.pageSize"
                :total="faqTotal"
                :page-sizes="[10, 20, 50, 100]"
                layout="total, sizes, prev, pager, next"
                @size-change="loadFaqs"
                @current-change="loadFaqs"
              />
            </div>
          </el-tab-pane>

          <el-tab-pane label="分类" name="categories">
            <div class="content-panel__header">
              <h2>分类列表</h2>
              <el-button type="primary" @click="openCategoryCreateDialog">新增分类</el-button>
            </div>
            <el-table v-loading="categoryLoading" :data="categories" empty-text="暂无分类">
              <el-table-column prop="categoryName" label="分类名称" min-width="180" />
              <el-table-column prop="sortOrder" label="排序" width="90" />
              <el-table-column label="状态" width="90">
                <template #default="{ row }: { row: KnowledgeCategory }">
                  <el-tag :type="row.status === 1 ? 'success' : 'info'">
                    {{ row.status === 1 ? '启用' : '禁用' }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column label="操作" width="190" fixed="right">
                <template #default="{ row }: { row: KnowledgeCategory }">
                  <el-button link type="primary" @click="openCategoryEditDialog(row)">编辑</el-button>
                  <el-button link type="primary" @click="toggleCategoryStatus(row)">
                    {{ row.status === 1 ? '禁用' : '启用' }}
                  </el-button>
                  <el-button link type="danger" @click="removeCategory(row)">删除</el-button>
                </template>
              </el-table-column>
            </el-table>
          </el-tab-pane>
        </el-tabs>
      </template>

      <el-empty v-else description="请选择或新增一个知识库" />
    </section>

    <el-dialog v-model="baseDialogVisible" :title="baseEditingId ? '编辑知识库' : '新增知识库'" width="560px">
      <el-form ref="baseFormRef" :model="baseForm" :rules="baseRules" label-width="90px">
        <el-form-item label="名称" prop="baseName">
          <el-input v-model="baseForm.baseName" placeholder="例如：门店常见问题" />
        </el-form-item>
        <el-form-item label="描述">
          <el-input v-model="baseForm.description" type="textarea" :rows="3" />
        </el-form-item>
        <el-form-item label="启用状态">
          <el-switch v-model="baseEnabled" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="baseForm.remark" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="baseDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="baseSaving" @click="saveBase">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="categoryDialogVisible"
      :title="categoryEditingId ? '编辑分类' : '新增分类'"
      width="520px"
    >
      <el-form ref="categoryFormRef" :model="categoryForm" :rules="categoryRules" label-width="90px">
        <el-form-item label="分类名称" prop="categoryName">
          <el-input v-model="categoryForm.categoryName" placeholder="例如：门店信息" />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="categoryForm.sortOrder" :min="0" />
        </el-form-item>
        <el-form-item label="启用状态">
          <el-switch v-model="categoryEnabled" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="categoryForm.remark" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="categoryDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="categorySaving" @click="saveCategory">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="faqDialogVisible" :title="faqEditingId ? '编辑 FAQ' : '新增 FAQ'" width="760px">
      <el-form ref="faqFormRef" :model="faqForm" :rules="faqRules" label-width="90px">
        <el-form-item label="分类">
          <el-select v-model="faqForm.categoryId" clearable placeholder="不选择分类">
            <el-option
              v-for="category in categories"
              :key="category.id"
              :label="category.categoryName"
              :value="category.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="问题" prop="question">
          <el-input v-model="faqForm.question" type="textarea" :rows="3" />
        </el-form-item>
        <el-form-item label="答案" prop="answer">
          <el-input v-model="faqForm.answer" type="textarea" :rows="5" />
        </el-form-item>
        <el-form-item label="关键词">
          <el-input v-model="faqForm.keywordText" placeholder="多个关键词可用逗号分隔" />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="faqForm.sortOrder" :min="0" />
        </el-form-item>
        <el-form-item label="启用状态">
          <el-switch v-model="faqEnabled" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="faqForm.remark" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="faqDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="faqSaving" @click="saveFaq">保存</el-button>
      </template>
    </el-dialog>
  </section>
</template>

<script setup lang="ts">
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus';
import { computed, onMounted, reactive, ref } from 'vue';
import {
  createKnowledgeBaseApi,
  createKnowledgeCategoryApi,
  createKnowledgeFaqApi,
  deleteKnowledgeBaseApi,
  deleteKnowledgeCategoryApi,
  deleteKnowledgeFaqApi,
  getKnowledgeBasesApi,
  getKnowledgeCategoriesApi,
  getKnowledgeFaqsApi,
  rebuildKnowledgeFaqEmbeddingsApi,
  updateKnowledgeBaseApi,
  updateKnowledgeBaseStatusApi,
  updateKnowledgeCategoryApi,
  updateKnowledgeCategoryStatusApi,
  updateKnowledgeFaqApi,
  updateKnowledgeFaqStatusApi,
  type SaveKnowledgeBasePayload,
  type SaveKnowledgeCategoryPayload,
  type SaveKnowledgeFaqPayload
} from '@/api/knowledge';
import type { KnowledgeBase, KnowledgeCategory, KnowledgeFaq } from '@/types/api';

const bases = ref<KnowledgeBase[]>([]);
const categories = ref<KnowledgeCategory[]>([]);
const faqs = ref<KnowledgeFaq[]>([]);
const selectedBase = ref<KnowledgeBase | null>(null);
const activeTab = ref('faqs');

const baseLoading = ref(false);
const categoryLoading = ref(false);
const faqLoading = ref(false);
const baseSaving = ref(false);
const categorySaving = ref(false);
const faqSaving = ref(false);
const embeddingRebuilding = ref(false);
const baseTotal = ref(0);
const faqTotal = ref(0);

const baseDialogVisible = ref(false);
const categoryDialogVisible = ref(false);
const faqDialogVisible = ref(false);
const baseEditingId = ref('');
const categoryEditingId = ref('');
const faqEditingId = ref('');
const baseFormRef = ref<FormInstance>();
const categoryFormRef = ref<FormInstance>();
const faqFormRef = ref<FormInstance>();

const baseQuery = reactive({
  page: 1,
  pageSize: 10,
  keyword: '',
  status: undefined as number | undefined
});

const faqQuery = reactive({
  page: 1,
  pageSize: 20,
  keyword: '',
  categoryId: '',
  status: undefined as number | undefined
});

const baseForm = reactive<SaveKnowledgeBasePayload>({
  baseName: '',
  description: '',
  status: 1,
  remark: ''
});

const categoryForm = reactive<SaveKnowledgeCategoryPayload>({
  categoryName: '',
  sortOrder: 0,
  status: 1,
  remark: ''
});

const faqForm = reactive<SaveKnowledgeFaqPayload>({
  categoryId: '',
  question: '',
  answer: '',
  keywordText: '',
  sortOrder: 0,
  status: 1,
  remark: ''
});

const baseEnabled = computed({
  get: () => baseForm.status === 1,
  set: (value: boolean) => {
    baseForm.status = value ? 1 : 0;
  }
});

const categoryEnabled = computed({
  get: () => categoryForm.status === 1,
  set: (value: boolean) => {
    categoryForm.status = value ? 1 : 0;
  }
});

const faqEnabled = computed({
  get: () => faqForm.status === 1,
  set: (value: boolean) => {
    faqForm.status = value ? 1 : 0;
  }
});

const baseRules: FormRules<typeof baseForm> = {
  baseName: [{ required: true, message: '请输入知识库名称', trigger: 'blur' }]
};

const categoryRules: FormRules<typeof categoryForm> = {
  categoryName: [{ required: true, message: '请输入分类名称', trigger: 'blur' }]
};

const faqRules: FormRules<typeof faqForm> = {
  question: [{ required: true, message: '请输入问题', trigger: 'blur' }],
  answer: [{ required: true, message: '请输入答案', trigger: 'blur' }]
};

onMounted(() => {
  void loadBases();
});

async function loadBases() {
  baseLoading.value = true;
  try {
    const result = await getKnowledgeBasesApi(baseQuery);
    bases.value = result.items;
    baseTotal.value = result.total;

    const firstBase = result.items[0];
    if (!selectedBase.value && firstBase) {
      selectedBase.value = firstBase;
      await loadCurrentBaseData();
    }

    if (selectedBase.value) {
      const refreshed = result.items.find((item) => item.id === selectedBase.value?.id);
      if (refreshed) {
        selectedBase.value = refreshed;
      }
    }
  } finally {
    baseLoading.value = false;
  }
}

async function handleBaseSelect(row?: KnowledgeBase) {
  if (!row || selectedBase.value?.id === row.id) {
    return;
  }

  selectedBase.value = row;
  faqQuery.page = 1;
  faqQuery.keyword = '';
  faqQuery.categoryId = '';
  faqQuery.status = undefined;
  await loadCurrentBaseData();
}

async function loadCurrentBaseData() {
  if (!selectedBase.value) {
    return;
  }

  await Promise.all([loadCategories(), loadFaqs()]);
}

async function loadCategories() {
  if (!selectedBase.value) {
    return;
  }

  categoryLoading.value = true;
  try {
    categories.value = await getKnowledgeCategoriesApi(selectedBase.value.id);
  } finally {
    categoryLoading.value = false;
  }
}

async function loadFaqs() {
  if (!selectedBase.value) {
    return;
  }

  faqLoading.value = true;
  try {
    const result = await getKnowledgeFaqsApi(selectedBase.value.id, faqQuery);
    faqs.value = result.items;
    faqTotal.value = result.total;
  } finally {
    faqLoading.value = false;
  }
}

function resetBaseQuery() {
  baseQuery.page = 1;
  baseQuery.keyword = '';
  baseQuery.status = undefined;
  void loadBases();
}

function resetFaqQuery() {
  faqQuery.page = 1;
  faqQuery.keyword = '';
  faqQuery.categoryId = '';
  faqQuery.status = undefined;
  void loadFaqs();
}

function resetBaseForm() {
  baseEditingId.value = '';
  Object.assign(baseForm, {
    baseName: '',
    description: '',
    status: 1,
    remark: ''
  });
}

function resetCategoryForm() {
  categoryEditingId.value = '';
  Object.assign(categoryForm, {
    categoryName: '',
    sortOrder: 0,
    status: 1,
    remark: ''
  });
}

function resetFaqForm() {
  faqEditingId.value = '';
  Object.assign(faqForm, {
    categoryId: '',
    question: '',
    answer: '',
    keywordText: '',
    sortOrder: 0,
    status: 1,
    remark: ''
  });
}

function openBaseCreateDialog() {
  resetBaseForm();
  baseDialogVisible.value = true;
}

function openBaseEditDialog(row: KnowledgeBase) {
  resetBaseForm();
  baseEditingId.value = row.id;
  Object.assign(baseForm, {
    baseName: row.baseName,
    description: row.description,
    status: row.status,
    remark: row.remark
  });
  baseDialogVisible.value = true;
}

function openCategoryCreateDialog() {
  resetCategoryForm();
  categoryDialogVisible.value = true;
}

function openCategoryEditDialog(row: KnowledgeCategory) {
  resetCategoryForm();
  categoryEditingId.value = row.id;
  Object.assign(categoryForm, {
    categoryName: row.categoryName,
    sortOrder: row.sortOrder,
    status: row.status,
    remark: row.remark
  });
  categoryDialogVisible.value = true;
}

function openFaqCreateDialog() {
  resetFaqForm();
  faqDialogVisible.value = true;
}

function openFaqEditDialog(row: KnowledgeFaq) {
  resetFaqForm();
  faqEditingId.value = row.id;
  Object.assign(faqForm, {
    categoryId: row.categoryId,
    question: row.question,
    answer: row.answer,
    keywordText: row.keywordText,
    sortOrder: row.sortOrder,
    status: row.status,
    remark: row.remark
  });
  faqDialogVisible.value = true;
}

async function saveBase() {
  await baseFormRef.value?.validate();
  baseSaving.value = true;
  try {
    if (baseEditingId.value) {
      await updateKnowledgeBaseApi(baseEditingId.value, baseForm);
    } else {
      const created = await createKnowledgeBaseApi(baseForm);
      selectedBase.value = created;
    }

    ElMessage.success('保存成功');
    baseDialogVisible.value = false;
    await loadBases();
    await loadCurrentBaseData();
  } finally {
    baseSaving.value = false;
  }
}

async function toggleBaseStatus(row: KnowledgeBase) {
  const updated = await updateKnowledgeBaseStatusApi(row.id, row.status === 1 ? 0 : 1);
  selectedBase.value = updated;
  ElMessage.success('状态已更新');
  await loadBases();
}

async function removeBase(row: KnowledgeBase) {
  await ElMessageBox.confirm(`确认删除知识库「${row.baseName}」吗？关联分类和 FAQ 也会被删除。`, '删除确认', {
    type: 'warning'
  });
  await deleteKnowledgeBaseApi(row.id);
  ElMessage.success('删除成功');
  if (selectedBase.value?.id === row.id) {
    selectedBase.value = null;
    categories.value = [];
    faqs.value = [];
  }
  await loadBases();
}

async function saveCategory() {
  if (!selectedBase.value) {
    return;
  }

  await categoryFormRef.value?.validate();
  categorySaving.value = true;
  try {
    if (categoryEditingId.value) {
      await updateKnowledgeCategoryApi(categoryEditingId.value, categoryForm);
    } else {
      await createKnowledgeCategoryApi(selectedBase.value.id, categoryForm);
    }

    ElMessage.success('保存成功');
    categoryDialogVisible.value = false;
    await loadCategories();
  } finally {
    categorySaving.value = false;
  }
}

async function toggleCategoryStatus(row: KnowledgeCategory) {
  await updateKnowledgeCategoryStatusApi(row.id, row.status === 1 ? 0 : 1);
  ElMessage.success('状态已更新');
  await loadCategories();
}

async function removeCategory(row: KnowledgeCategory) {
  await ElMessageBox.confirm(`确认删除分类「${row.categoryName}」吗？该分类下 FAQ 会变为未分类。`, '删除确认', {
    type: 'warning'
  });
  await deleteKnowledgeCategoryApi(row.id);
  ElMessage.success('删除成功');
  await loadCategories();
  await loadFaqs();
}

async function saveFaq() {
  if (!selectedBase.value) {
    return;
  }

  await faqFormRef.value?.validate();
  faqSaving.value = true;
  try {
    const payload = {
      ...faqForm,
      categoryId: faqForm.categoryId || null
    };

    if (faqEditingId.value) {
      await updateKnowledgeFaqApi(faqEditingId.value, payload);
    } else {
      await createKnowledgeFaqApi(selectedBase.value.id, payload);
    }

    ElMessage.success('保存成功');
    faqDialogVisible.value = false;
    await loadFaqs();
    await loadBases();
  } finally {
    faqSaving.value = false;
  }
}

async function toggleFaqStatus(row: KnowledgeFaq) {
  await updateKnowledgeFaqStatusApi(row.id, row.status === 1 ? 0 : 1);
  ElMessage.success('状态已更新');
  await loadFaqs();
}

async function removeFaq(row: KnowledgeFaq) {
  await ElMessageBox.confirm(`确认删除 FAQ「${row.question}」吗？`, '删除确认', {
    type: 'warning'
  });
  await deleteKnowledgeFaqApi(row.id);
  ElMessage.success('删除成功');
  await loadFaqs();
  await loadBases();
}

async function rebuildFaqEmbeddings() {
  if (!selectedBase.value) {
    return;
  }

  embeddingRebuilding.value = true;
  try {
    const result = await rebuildKnowledgeFaqEmbeddingsApi(selectedBase.value.id);
    ElMessage.success(
      `向量重建完成：更新 ${result.updated} 条，失败 ${result.failed} 条，跳过 ${result.skipped} 条`
    );
    if (result.failed > 0 && result.message) {
      ElMessage.warning(result.message);
    }
    await loadFaqs();
  } finally {
    embeddingRebuilding.value = false;
  }
}

function formatDateTime(value: string | null) {
  if (!value) {
    return '-';
  }

  return new Date(value).toLocaleString();
}
</script>
