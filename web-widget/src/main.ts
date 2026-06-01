import { mountAiCustomerWidget, type AiCustomerWidget, type AiCustomerWidgetOptions } from './widget';

type WidgetApi = {
  init: (options: AiCustomerWidgetOptions) => AiCustomerWidget;
  destroy: () => void;
};

declare global {
  interface Window {
    AiCustomerWidget?: WidgetApi;
  }
}

let instance: AiCustomerWidget | null = null;

function init(options: AiCustomerWidgetOptions) {
  instance?.destroy();
  instance = mountAiCustomerWidget(options);
  return instance;
}

function destroy() {
  instance?.destroy();
  instance = null;
}

function autoMount() {
  const script = findCurrentScript();
  const channelKey = script?.dataset.channelKey || '';
  if (!script || !channelKey) {
    return;
  }

  init({
    channelKey,
    apiBase: script.dataset.apiBase || inferApiBase(script),
    title: script.dataset.title,
    primaryColor: script.dataset.primaryColor
  });
}

function findCurrentScript() {
  const current = document.currentScript;
  if (current instanceof HTMLScriptElement) {
    return current;
  }

  const scripts = Array.from(document.querySelectorAll<HTMLScriptElement>('script[data-channel-key]'));
  return scripts.find((item) => item.src.includes('ai-customer-widget')) || scripts.at(-1) || null;
}

function inferApiBase(script: HTMLScriptElement) {
  try {
    return new URL(script.src).origin;
  } catch {
    return window.location.origin;
  }
}

window.AiCustomerWidget = {
  init,
  destroy
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', autoMount, { once: true });
} else {
  autoMount();
}
