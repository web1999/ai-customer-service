<template>
  <section class="content-panel">
    <div class="content-panel__header">
      <h2>{{ title }}</h2>
      <el-button type="primary">新增</el-button>
    </div>
    <el-empty description="模块开发中" />
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';

const route = useRoute();
const title = computed(() => String(route.meta.title || '模块'));
</script>
