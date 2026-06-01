export type WidgetConfig = {
  enabled: boolean;
  channelKey: string;
  title: string;
  botName: string;
  welcomeMessage: string;
  manualContact: string;
  theme: {
    primaryColor: string;
  };
};

export type StreamPayload = {
  channelKey: string;
  visitorId: string;
  message: string;
  pageUrl: string;
  referrer: string;
};

export type StreamDoneData = {
  recordId: string;
  recordPersisted?: boolean;
  isFallback: boolean;
  needHuman: boolean;
  fallbackType: string;
  errorMessage: string;
  latencyMs: number;
  tokenUsage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
};

type ApiEnvelope<T> = {
  code: number;
  message: string;
  data: T;
};

type StreamCallbacks = {
  signal?: AbortSignal;
  onDelta: (text: string) => void;
  onDone: (data: StreamDoneData) => void;
  onError: (message: string) => void;
};

type ParsedSseEvent = {
  event: string;
  data: unknown;
};

export async function fetchWidgetConfig(apiBase: string, channelKey: string) {
  const response = await fetch(
    `${normalizeApiBase(apiBase)}/api/public/web-chat/config?channelKey=${encodeURIComponent(channelKey)}`,
    {
      headers: {
        Accept: 'application/json'
      }
    }
  );
  const result = (await response.json()) as ApiEnvelope<WidgetConfig> | WidgetConfig;

  if ('code' in result) {
    if (!response.ok || result.code !== 0) {
      throw new Error(result.message || '客服配置加载失败');
    }

    return result.data;
  }

  if (!response.ok) {
    throw new Error('客服配置加载失败');
  }

  return result;
}

export async function streamChatMessage(
  apiBase: string,
  payload: StreamPayload,
  callbacks: StreamCallbacks
) {
  const response = await fetch(`${normalizeApiBase(apiBase)}/api/public/web-chat/messages/stream`, {
    method: 'POST',
    headers: {
      Accept: 'text/event-stream',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload),
    signal: callbacks.signal
  });

  if (!response.ok) {
    throw new Error(await readHttpError(response));
  }

  if (!response.body) {
    throw new Error('浏览器不支持流式响应');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }

      buffer += decoder.decode(value, { stream: true });
      const events = splitSseEvents(buffer);
      buffer = events.rest;

      for (const rawEvent of events.items) {
        handleSseEvent(parseSseEvent(rawEvent), callbacks);
      }
    }

    if (buffer.trim()) {
      handleSseEvent(parseSseEvent(buffer), callbacks);
    }
  } finally {
    reader.releaseLock();
  }
}

function handleSseEvent(event: ParsedSseEvent, callbacks: StreamCallbacks) {
  if (event.event === 'delta') {
    const data = event.data as { text?: string };
    if (data.text) {
      callbacks.onDelta(data.text);
    }
    return;
  }

  if (event.event === 'done') {
    callbacks.onDone(event.data as StreamDoneData);
    return;
  }

  if (event.event === 'error') {
    const data = event.data as { message?: string };
    callbacks.onError(data.message || '当前客服暂时不可用，请稍后再试');
  }
}

function splitSseEvents(buffer: string) {
  const normalized = buffer.replace(/\r\n/g, '\n');
  const parts = normalized.split('\n\n');

  return {
    items: parts.slice(0, -1),
    rest: parts.at(-1) || ''
  };
}

function parseSseEvent(rawEvent: string): ParsedSseEvent {
  const lines = rawEvent.split('\n');
  let event = 'message';
  const dataLines: string[] = [];

  for (const line of lines) {
    if (line.startsWith('event:')) {
      event = line.slice(6).trim();
    }
    if (line.startsWith('data:')) {
      dataLines.push(line.slice(5).trimStart());
    }
  }

  const dataText = dataLines.join('\n');
  if (!dataText) {
    return { event, data: null };
  }

  try {
    return { event, data: JSON.parse(dataText) };
  } catch {
    return { event, data: dataText };
  }
}

async function readHttpError(response: Response) {
  try {
    const result = (await response.json()) as Partial<ApiEnvelope<unknown>>;
    return result.message || '当前客服暂时不可用，请稍后再试';
  } catch {
    return '当前客服暂时不可用，请稍后再试';
  }
}

function normalizeApiBase(apiBase: string) {
  return apiBase.trim().replace(/\/+$/, '');
}
