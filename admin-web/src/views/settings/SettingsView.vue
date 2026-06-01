<template>
  <section class="content-panel settings-view">
    <div class="content-panel__header">
      <h2>系统设置</h2>
    </div>

    <el-form
      ref="formRef"
      v-loading="loading"
      :model="form"
      :rules="rules"
      label-width="160px"
      class="settings-form"
    >
      <el-form-item label="系统名称" prop="systemName">
        <el-input v-model="form.systemName" maxlength="100" show-word-limit />
      </el-form-item>
      <el-form-item label="全局人工联系方式" prop="globalManualContact">
        <el-input
          v-model="form.globalManualContact"
          type="textarea"
          :rows="3"
          placeholder="例如：客服电话、企业微信、工作时间"
        />
      </el-form-item>
      <el-form-item label="全局默认兜底话术" prop="globalDefaultFallbackReply">
        <el-input v-model="form.globalDefaultFallbackReply" type="textarea" :rows="4" />
      </el-form-item>
      <el-form-item label="日志保留天数" prop="logRetentionDays">
        <el-input-number v-model="form.logRetentionDays" :min="1" :step="30" />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" :loading="saving" @click="save">保存设置</el-button>
      </el-form-item>
    </el-form>
  </section>
</template>

<script setup lang="ts">
import { ElMessage, type FormInstance, type FormRules } from 'element-plus';
import { onMounted, reactive, ref } from 'vue';
import { getSettingsApi, updateSettingsApi, type SaveSettingsPayload } from '@/api/settings';

const loading = ref(false);
const saving = ref(false);
const formRef = ref<FormInstance>();
const form = reactive<SaveSettingsPayload>({
  systemName: 'AI 客服系统',
  globalManualContact: '',
  globalDefaultFallbackReply: '抱歉，当前暂时无法回答，请联系人工客服。',
  logRetentionDays: 180
});

const rules: FormRules<typeof form> = {
  systemName: [{ required: true, message: '请输入系统名称', trigger: 'blur' }],
  globalDefaultFallbackReply: [{ required: true, message: '请输入默认兜底话术', trigger: 'blur' }]
};

onMounted(() => {
  void loadSettings();
});

async function loadSettings() {
  loading.value = true;
  try {
    Object.assign(form, await getSettingsApi());
  } finally {
    loading.value = false;
  }
}

async function save() {
  await formRef.value?.validate();
  saving.value = true;
  try {
    Object.assign(form, await updateSettingsApi(form));
    ElMessage.success('设置已保存');
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
.settings-view {
  max-width: 880px;
}

.settings-form {
  margin-top: 18px;
}
</style>
