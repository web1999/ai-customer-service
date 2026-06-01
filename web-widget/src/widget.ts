import {
  fetchWidgetConfig,
  streamChatMessage,
  type StreamDoneData,
  type WidgetConfig
} from './api';
import { widgetStyles } from './styles';

export type AiCustomerWidgetOptions = {
  channelKey: string;
  apiBase: string;
  title?: string;
  primaryColor?: string;
};

type ChatMessage = {
  id: string;
  role: 'assistant' | 'user';
  content: string;
  thinking?: boolean;
  error?: boolean;
  needHuman?: boolean;
};

type TypeQueueItem = {
  messageId: string;
  char: string;
};

const DEFAULT_CONFIG: WidgetConfig = {
  enabled: true,
  channelKey: '',
  title: '在线客服',
  botName: '',
  welcomeMessage: '您好，我是智能客服，请问有什么可以帮您？',
  manualContact: '',
  theme: {
    primaryColor: '#2563eb'
  }
};

export class AiCustomerWidget {
  private readonly host: HTMLDivElement;
  private readonly shadow: ShadowRoot;
  private readonly options: AiCustomerWidgetOptions;
  private config: WidgetConfig;
  private isOpen = false;
  private isBusy = false;
  private abortController: AbortController | null = null;
  private messages: ChatMessage[] = [];
  private typeQueue: TypeQueueItem[] = [];
  private isTyping = false;
  private viewportHandler: (() => void) | null = null;

  constructor(options: AiCustomerWidgetOptions) {
    this.options = options;
    this.config = {
      ...DEFAULT_CONFIG,
      channelKey: options.channelKey,
      title: options.title || DEFAULT_CONFIG.title,
      theme: {
        primaryColor: options.primaryColor || DEFAULT_CONFIG.theme.primaryColor
      }
    };
    this.host = document.createElement('div');
    this.shadow = this.host.attachShadow({ mode: 'open' });
  }

  mount() {
    if (!this.options.channelKey) {
      return;
    }

    this.host.setAttribute('data-ai-customer-widget', this.options.channelKey);
    document.body.appendChild(this.host);
    this.renderShell();
    this.bindEvents();
    this.loadConfig();
  }

  destroy() {
    this.stopViewportListener();
    this.abortController?.abort();
    this.host.remove();
  }

  private async loadConfig() {
    try {
      const config = await fetchWidgetConfig(this.options.apiBase, this.options.channelKey);
      this.config = {
        ...this.config,
        ...config,
        title: this.options.title || config.title || this.config.title,
        theme: {
          ...this.config.theme,
          ...config.theme,
          primaryColor: this.options.primaryColor || config.theme.primaryColor || this.config.theme.primaryColor
        }
      };
    } catch {
      this.config = {
        ...this.config,
        enabled: false
      };
    }

    this.messages = [
      {
        id: this.createId(),
        role: 'assistant',
        content: this.config.enabled ? this.config.welcomeMessage : '当前客服暂时不可用，请稍后再试。',
        error: !this.config.enabled
      }
    ];
    this.syncTheme();
    this.renderHeader();
    this.renderMessages();
    this.syncControls();
  }

  private renderShell() {
    this.shadow.innerHTML = `
      <style>${widgetStyles}</style>
      <div class="acw-shell" style="--acw-primary: ${escapeAttribute(this.config.theme.primaryColor)}">
        <section class="acw-panel" aria-label="在线客服" aria-hidden="true">
          <header class="acw-header">
            <div class="acw-header-row">
              <div class="acw-title-block">
                <div class="acw-title" data-title></div>
                <div class="acw-subtitle">
                  <span class="acw-status-dot"></span>
                  <span data-subtitle></span>
                </div>
              </div>
              <button class="acw-icon-button" type="button" data-close title="收起" aria-label="收起">
                ${closeIcon()}
              </button>
            </div>
          </header>
          <div class="acw-messages" data-messages></div>
          <form class="acw-composer" data-form>
            <div class="acw-composer-inner">
              <textarea class="acw-input" data-input rows="1" maxlength="2000" placeholder="输入你的问题"></textarea>
              <button class="acw-send" data-send type="submit" title="发送" aria-label="发送">
                ${sendIcon()}
              </button>
            </div>
          </form>
        </section>
        <button class="acw-launcher" type="button" data-launcher title="在线客服" aria-label="在线客服">
          ${chatIcon()}
        </button>
      </div>
    `;
    this.renderHeader();
    this.renderMessages();
    this.syncControls();
  }

  private bindEvents() {
    this.getElement<HTMLButtonElement>('[data-launcher]').addEventListener('click', () => {
      this.toggleOpen();
    });
    this.getElement<HTMLButtonElement>('[data-close]').addEventListener('click', () => {
      this.setOpen(false);
    });
    this.getElement<HTMLFormElement>('[data-form]').addEventListener('submit', (event) => {
      event.preventDefault();
      if (this.isBusy) {
        this.stopStream();
        return;
      }
      void this.sendMessage();
    });
    this.getElement<HTMLTextAreaElement>('[data-input]').addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        if (!this.isBusy) {
          void this.sendMessage();
        }
      }
    });
    this.getElement<HTMLTextAreaElement>('[data-input]').addEventListener('input', () => {
      this.resizeInput();
      this.syncControls();
    });
  }

  private toggleOpen() {
    this.setOpen(!this.isOpen);
  }

  private setOpen(value: boolean) {
    this.isOpen = value;
    const shell = this.getElement<HTMLElement>('.acw-shell');
    const panel = this.getElement<HTMLElement>('.acw-panel');
    shell.classList.toggle('is-open', value);
    panel.setAttribute('aria-hidden', String(!value));

    if (value) {
      this.startViewportListener();
      window.setTimeout(() => this.getElement<HTMLTextAreaElement>('[data-input]').focus(), 120);
      this.scrollToBottom();
    } else {
      this.stopViewportListener();
    }
  }

  private isMobile() {
    return window.matchMedia('(max-width: 520px)').matches;
  }

  private startViewportListener() {
    if (!this.isMobile() || this.viewportHandler) {
      return;
    }

    const vv = window.visualViewport;
    if (!vv) {
      return;
    }

    this.viewportHandler = () => {
      const shell = this.getElement<HTMLElement>('.acw-shell');
      const panel = this.getElement<HTMLElement>('.acw-panel');
      const layoutH = window.innerHeight;
      const visualH = vv.height;
      const kbHeight = layoutH - visualH - vv.offsetTop;
      const isKbOpen = kbHeight > 120;

      shell.classList.toggle('is-kb-open', isKbOpen);
      panel.style.setProperty('--acw-vh', `${visualH}px`);

      if (isKbOpen) {
        window.setTimeout(() => this.scrollToBottom(), 60);
      }
    };

    vv.addEventListener('resize', this.viewportHandler);
    vv.addEventListener('scroll', this.viewportHandler);
    this.viewportHandler();
  }

  private stopViewportListener() {
    if (!this.viewportHandler) {
      return;
    }

    const vv = window.visualViewport;
    if (vv) {
      vv.removeEventListener('resize', this.viewportHandler);
      vv.removeEventListener('scroll', this.viewportHandler);
    }

    const shell = this.getElement<HTMLElement>('.acw-shell');
    shell.classList.remove('is-kb-open');
    this.viewportHandler = null;
  }

  private async sendMessage() {
    const input = this.getElement<HTMLTextAreaElement>('[data-input]');
    const text = input.value.trim();
    if (!text || this.isBusy || !this.config.enabled) {
      return;
    }

    const assistantId = this.createId();
    this.messages.push({ id: this.createId(), role: 'user', content: text });
    this.messages.push({ id: assistantId, role: 'assistant', content: '', thinking: true });
    input.value = '';
    this.resizeInput();
    this.isBusy = true;
    this.abortController = new AbortController();
    this.renderMessages();
    this.syncControls();

    try {
      await streamChatMessage(
        this.options.apiBase,
        {
          channelKey: this.options.channelKey,
          visitorId: this.getVisitorId(),
          message: text,
          pageUrl: window.location.href,
          referrer: document.referrer
        },
        {
          signal: this.abortController.signal,
          onDelta: (delta) => this.enqueueText(assistantId, delta),
          onDone: (data) => this.applyDoneState(assistantId, data),
          onError: (message) => this.applyErrorState(assistantId, message)
        }
      );
    } catch (error) {
      if (!this.abortController.signal.aborted) {
        this.applyErrorState(assistantId, error instanceof Error ? error.message : '当前客服暂时不可用，请稍后再试');
      }
    } finally {
      this.isBusy = false;
      this.abortController = null;
      this.syncControls();
      this.renderMessages();
    }
  }

  private stopStream() {
    this.abortController?.abort();
    this.isBusy = false;
    const latestAssistant = [...this.messages].reverse().find((message) => message.role === 'assistant');
    if (latestAssistant && !latestAssistant.content) {
      latestAssistant.content = '已停止生成。';
    }
    if (latestAssistant) {
      latestAssistant.thinking = false;
    }
    this.syncControls();
    this.renderMessages();
  }

  private enqueueText(messageId: string, text: string) {
    const message = this.messages.find((item) => item.id === messageId);
    if (message) {
      message.thinking = false;
    }
    this.typeQueue.push(...Array.from(text).map((char) => ({ messageId, char })));
    if (!this.isTyping) {
      this.typeNext();
    }
  }

  private typeNext() {
    const item = this.typeQueue.shift();
    if (!item) {
      this.isTyping = false;
      return;
    }

    this.isTyping = true;
    const message = this.messages.find((entry) => entry.id === item.messageId);
    if (message) {
      message.content += item.char;
      message.thinking = false;
      this.renderMessages();
    }

    window.setTimeout(() => this.typeNext(), this.getTypeDelay(item.char));
  }

  private applyDoneState(messageId: string, data: StreamDoneData) {
    const message = this.messages.find((item) => item.id === messageId);
    if (!message) {
      return;
    }

    message.thinking = false;
    message.needHuman = data.needHuman;
  }

  private applyErrorState(messageId: string, errorMessage: string) {
    const message = this.messages.find((item) => item.id === messageId);
    if (!message) {
      return;
    }

    message.content = errorMessage;
    message.thinking = false;
    message.error = true;
    this.typeQueue = this.typeQueue.filter((item) => item.messageId !== messageId);
    this.renderMessages();
  }

  private renderHeader() {
    this.getElement<HTMLElement>('[data-title]').textContent = this.config.title;
    this.getElement<HTMLElement>('[data-subtitle]').textContent = this.config.enabled ? '在线响应中' : '暂不可用';
  }

  private renderMessages() {
    const list = this.getElement<HTMLElement>('[data-messages]');
    list.innerHTML = this.messages.map((message) => this.renderMessage(message)).join('');
    this.scrollToBottom();
  }

  private renderMessage(message: ChatMessage) {
    const stateClass = [
      'acw-message',
      message.role === 'user' ? 'is-user' : 'is-assistant',
      message.error ? 'is-error' : ''
    ]
      .filter(Boolean)
      .join(' ');

    const content = message.thinking ? thinkingHtml() : escapeHtml(message.content);
    const human = message.needHuman && this.config.manualContact
      ? `<div class="acw-human">${escapeHtml(this.config.manualContact)}</div>`
      : '';

    return `
      <div class="${stateClass}">
        <div class="acw-bubble">${content}${human}</div>
      </div>
    `;
  }

  private syncControls() {
    const input = this.getElement<HTMLTextAreaElement>('[data-input]');
    const send = this.getElement<HTMLButtonElement>('[data-send]');
    const canSend = Boolean(input.value.trim()) && this.config.enabled;

    input.disabled = !this.config.enabled;
    send.disabled = this.isBusy ? false : !canSend;
    send.classList.toggle('is-stop', this.isBusy);
    send.title = this.isBusy ? '停止生成' : '发送';
    send.setAttribute('aria-label', this.isBusy ? '停止生成' : '发送');
    send.innerHTML = this.isBusy ? stopIcon() : sendIcon();
  }

  private syncTheme() {
    this.getElement<HTMLElement>('.acw-shell').style.setProperty('--acw-primary', this.config.theme.primaryColor);
  }

  private resizeInput() {
    const input = this.getElement<HTMLTextAreaElement>('[data-input]');
    input.style.height = 'auto';
    input.style.height = `${Math.min(input.scrollHeight, 96)}px`;
  }

  private scrollToBottom() {
    const list = this.getElement<HTMLElement>('[data-messages]');
    list.scrollTop = list.scrollHeight;
  }

  private getVisitorId() {
    const key = `ai-customer-widget:${this.options.channelKey}:visitor-id`;
    const existing = window.localStorage.getItem(key);
    if (existing) {
      return existing;
    }

    const visitorId = window.crypto?.randomUUID?.() || `visitor_${Date.now()}_${Math.random().toString(16).slice(2)}`;
    window.localStorage.setItem(key, visitorId);
    return visitorId;
  }

  private createId() {
    return window.crypto?.randomUUID?.() || `${Date.now()}_${Math.random().toString(16).slice(2)}`;
  }

  private getTypeDelay(char: string) {
    if (/[，。！？,.!?]/.test(char)) {
      return 42;
    }

    return 14;
  }

  private getElement<T extends Element>(selector: string) {
    const element = this.shadow.querySelector<T>(selector);
    if (!element) {
      throw new Error(`Missing widget element: ${selector}`);
    }

    return element;
  }
}

export function mountAiCustomerWidget(options: AiCustomerWidgetOptions) {
  const widget = new AiCustomerWidget(options);
  widget.mount();
  return widget;
}

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function escapeAttribute(value: string) {
  return escapeHtml(value).replaceAll('`', '&#096;');
}

function chatIcon() {
  return `
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 8.8C5 6.7 6.7 5 8.8 5h6.4C17.3 5 19 6.7 19 8.8v3.8c0 2.1-1.7 3.8-3.8 3.8h-3.9l-3.8 2.7v-2.9A3.8 3.8 0 0 1 5 12.6V8.8Z" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>
      <path d="M8.6 10.4h6.8M8.6 13.2h4.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
    </svg>
  `;
}

function closeIcon() {
  return `
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 9l6 6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `;
}

function sendIcon() {
  return `
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12h13M13 6l6 6-6 6" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `;
}

function stopIcon() {
  return `
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M8 8h8v8H8z" fill="currentColor"/>
    </svg>
  `;
}

function thinkingHtml() {
  return '<span class="acw-thinking" aria-label="正在思考"><i></i><i></i><i></i></span>';
}
