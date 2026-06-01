import { defineStore } from 'pinia';
import { ref, watch } from 'vue';

export type ThemeMode = 'light' | 'dark';

interface ViewTransition {
  ready: Promise<void>;
  finished: Promise<void>;
  updateCallbackDone: Promise<void>;
}

type DocumentWithViewTransition = Document & {
  startViewTransition?: (callback: () => void) => ViewTransition;
};

export const useThemeStore = defineStore('theme', () => {
  const stored = localStorage.getItem('theme') as ThemeMode | null;
  const mode = ref<ThemeMode>(stored || 'light');

  function applyTheme(value: ThemeMode) {
    document.documentElement.setAttribute('data-theme', value);
  }

  function toggle(event?: MouseEvent) {
    const next = mode.value === 'light' ? 'dark' : 'light';
    const viewTransitionDocument = document as DocumentWithViewTransition;

    if (!viewTransitionDocument.startViewTransition) {
      mode.value = next;
      return;
    }

    // 计算点击坐标，用于圆形扩散中心
    const x = event?.clientX ?? window.innerWidth / 2;
    const y = event?.clientY ?? window.innerHeight / 2;
    // 计算能覆盖全屏的圆的半径
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    document.documentElement.style.setProperty('--vt-x', `${x}px`);
    document.documentElement.style.setProperty('--vt-y', `${y}px`);
    document.documentElement.style.setProperty('--vt-r', `${endRadius}px`);

    viewTransitionDocument.startViewTransition(() => {
      mode.value = next;
    });
  }

  watch(mode, (val) => {
    localStorage.setItem('theme', val);
    applyTheme(val);
  }, { immediate: true });

  return { mode, toggle };
});
