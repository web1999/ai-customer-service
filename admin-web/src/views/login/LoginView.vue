<template>
  <main class="login-view">
    <section class="login-view__showcase">
      <div class="login-view__showcase-content">
        <div class="login-view__brand">
          <div class="login-view__brand-icon">
            <el-icon><Service /></el-icon>
          </div>
          <div>
            <span class="login-view__brand-text">AI 客服系统</span>
            <span class="login-view__brand-subtitle">Service Console</span>
          </div>
        </div>

        <div class="login-view__headline-block">
          <span class="login-view__eyebrow">客服运营工作台</span>
          <h1 class="login-view__headline">把每一次咨询变成可追踪的服务流程</h1>
          <p class="login-view__desc">
            聚合渠道、知识库、模型配置与回复记录，让 AI 客服的运行状态一眼可见。
          </p>
        </div>

        <div class="login-view__ops-card">
          <div class="login-view__ops-header">
            <div>
              <span>今日服务状态</span>
              <strong>稳定运行</strong>
            </div>
            <span class="login-view__live">
              <i></i>
              Live
            </span>
          </div>

          <div class="login-view__metric-grid">
            <div>
              <strong>98.6%</strong>
              <span>AI 回复率</span>
            </div>
            <div>
              <strong>42ms</strong>
              <span>检索耗时</span>
            </div>
            <div>
              <strong>7</strong>
              <span>在线渠道</span>
            </div>
          </div>

          <div class="login-view__conversation">
            <div class="login-view__message login-view__message--user">
              <span>用户</span>
              <p>这个订单可以修改收货地址吗？</p>
            </div>
            <div class="login-view__message login-view__message--ai">
              <span>AI 客服</span>
              <p>已命中售后 FAQ，建议回复并同步人工兜底规则。</p>
            </div>
          </div>

          <div class="login-view__ops-footer">
            <span>
              <el-icon><ChatDotRound /></el-icon>
              多渠道
            </span>
            <span>
              <el-icon><Collection /></el-icon>
              知识库
            </span>
            <span>
              <el-icon><Cpu /></el-icon>
              模型配置
            </span>
          </div>
        </div>
      </div>
    </section>

    <section class="login-view__form-section">
      <div class="login-view__panel">
        <div class="login-view__panel-mark">
          <el-icon><Service /></el-icon>
        </div>
        <h1>欢迎回来</h1>
        <p class="login-view__subtitle">登录管理员账号，进入客服运营后台</p>
        <el-form ref="formRef" :model="form" :rules="rules" label-position="top" @keyup.enter="handleLogin">
          <el-form-item label="账号">
            <el-input v-model="form.username" placeholder="请输入账号" size="large" />
          </el-form-item>
          <el-form-item label="密码">
            <el-input v-model="form.password" type="password" placeholder="请输入密码" show-password size="large" />
          </el-form-item>
          <el-button
            type="primary"
            class="login-view__button"
            :loading="loading"
            size="large"
            @click="handleLogin"
          >
            登录
          </el-button>
        </el-form>
        <div class="login-view__security-note">
          <span></span>
          <p>登录会话受后台权限校验保护</p>
        </div>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
import { ElMessage, type FormInstance, type FormRules } from 'element-plus';
import { ChatDotRound, Collection, Cpu, Service } from '@element-plus/icons-vue';
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';

const router = useRouter();
const authStore = useAuthStore();
const formRef = ref<FormInstance>();
const loading = ref(false);

const form = reactive({
  username: '',
  password: ''
});

const rules: FormRules<typeof form> = {
  username: [{ required: true, message: '请输入账号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
};

async function handleLogin() {
  await formRef.value?.validate();
  loading.value = true;
  try {
    await authStore.login(form);
    ElMessage.success('登录成功');
    await router.push(authStore.isPlatformAdmin ? '/platform/tenants' : '/');
  } finally {
    loading.value = false;
  }
}
</script>
