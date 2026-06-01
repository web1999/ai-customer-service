export type ApiResponse<T> = {
  code: number;
  message: string;
  data: T;
};

export type PageResult<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
};

export type AdminUser = {
  id: string;
  username: string;
  tenantId: string | null;
  userRole: 'platform_admin' | 'tenant_admin';
  displayName: string;
  avatarUrl: string;
  status: number;
  lastLoginAt: string | null;
};

export type TenantAccessInfo = {
  id: string;
  tenantName: string;
  tenantCode: string;
  allowedChannelTypes: string[];
  rateLimitPerMinute: number;
  status: number;
};

export type PlanAccessInfo = {
  id: string;
  planCode: string;
  planName: string;
  features: Record<string, boolean>;
  limits: Record<string, number>;
};

export type AuthContext = {
  user: AdminUser;
  tenant: TenantAccessInfo | null;
  plan: PlanAccessInfo | null;
};

export type LoginResult = {
  accessToken: string;
} & AuthContext;

export type DashboardSummary = {
  todayMessageCount: number;
  todayAiReplyCount: number;
  todayFallbackCount: number;
  todayFailedCount: number;
};

export type DashboardRecentRecord = {
  id: string;
  createdAt: string;
  channelId: string;
  channelName: string;
  botId: string;
  botName: string;
  externalUserId: string;
  userQuestion: string;
  aiReply: string;
  isSuccess: boolean;
  isFallback: boolean;
  fallbackType: string;
  isNeedHuman: boolean;
  latencyMs: number;
};

export type ModelConfig = {
  id: string;
  configName: string;
  providerName: string;
  providerType: string;
  modelUsage: string;
  baseUrl: string;
  hasApiKey: boolean;
  modelName: string;
  embeddingDimension: number;
  temperature: number;
  maxTokens: number;
  timeoutMs: number;
  isDefault: boolean;
  status: number;
  createdAt: string;
  updatedAt: string;
  remark: string;
};

export type PromptConfig = {
  id: string;
  promptName: string;
  systemPrompt: string;
  replyStyle: string;
  forbiddenRule: string;
  fallbackRule: string;
  status: number;
  createdAt: string;
  updatedAt: string;
  remark: string;
};

export type KnowledgeBase = {
  id: string;
  baseName: string;
  description: string;
  faqCount: number;
  status: number;
  createdAt: string;
  updatedAt: string;
  remark: string;
};

export type KnowledgeCategory = {
  id: string;
  baseId: string;
  categoryName: string;
  sortOrder: number;
  status: number;
  createdAt: string;
  updatedAt: string;
  remark: string;
};

export type KnowledgeFaq = {
  id: string;
  baseId: string;
  categoryId: string;
  categoryName: string;
  question: string;
  answer: string;
  keywordText: string;
  hasEmbedding: boolean;
  embeddingModelName: string;
  embeddingUpdatedAt: string | null;
  sortOrder: number;
  status: number;
  createdAt: string;
  updatedAt: string;
  remark: string;
};

export type BotKnowledgeBase = {
  id: string;
  baseName: string;
  status: number;
};

export type BotConfig = {
  id: string;
  tenantId: string;
  botName: string;
  description: string;
  welcomeMessage: string;
  defaultReply: string;
  manualContact: string;
  fallbackReply: string;
  modelId: string;
  modelName: string;
  promptId: string;
  promptName: string;
  knowledgeBaseIds: string[];
  knowledgeBases: BotKnowledgeBase[];
  replyMode: string;
  unknownAnswerMode: string;
  isAiEnabled: boolean;
  status: number;
  createdAt: string;
  updatedAt: string;
  remark: string;
};

export type ChannelConfig = {
  id: string;
  tenantId: string;
  tenantName: string;
  channelName: string;
  channelKey: string;
  channelType: string;
  appId: string;
  hasAppSecret: boolean;
  hasToken: boolean;
  hasEncodingAesKey: boolean;
  botId: string;
  botName: string;
  callbackUrl: string;
  allowedOrigins: string[];
  widgetTitle: string;
  widgetPrimaryColor: string;
  widgetWelcomeMessage: string;
  status: number;
  createdAt: string;
  updatedAt: string;
  remark: string;
};

export type ChannelTestResult = {
  success: boolean;
  missingFields: string[];
  callbackUrl: string;
};

export type ChatFaqHit = {
  id: string;
  baseId: string;
  question: string;
  answer: string;
  keywordText: string;
  sortOrder: number;
  keywordScore: number;
  vectorScore: number;
  finalScore: number;
  matchedBy: string;
};

export type RebuildFaqEmbeddingsResult = {
  total: number;
  updated: number;
  failed: number;
  skipped: number;
  message: string;
};

export type ChatTokenUsage = {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
};

export type ChatReplyResult = {
  reply: string;
  replyMode: string;
  hitFaqs: ChatFaqHit[];
  fallbackType: string;
  isFallback: boolean;
  needHuman: boolean;
  errorMessage: string;
  latencyMs: number;
  tokenUsage: ChatTokenUsage;
  recordId: string;
  recordPersisted?: boolean;
};

export type ChatFaqSearchResult = {
  items: ChatFaqHit[];
  total: number;
};

export type ChatRecord = {
  id: string;
  conversationId: string;
  channelId: string;
  channelName: string;
  botId: string;
  botName: string;
  modelId: string;
  modelName: string;
  promptId: string;
  promptName: string;
  hitFaqId: string;
  hitFaqQuestion: string;
  externalUserId: string;
  externalMessageId: string;
  messageType: string;
  userQuestion: string;
  aiReply: string;
  hitFaqIds: unknown;
  hitFaqText: string;
  replyMode: string;
  isSuccess: boolean;
  isFallback: boolean;
  fallbackType: string;
  isNeedHuman: boolean;
  errorMessage: string;
  latencyMs: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  createdAt: string;
  updatedAt: string;
};

export type Conversation = {
  id: string;
  channelId: string;
  channelName: string;
  botId: string;
  botName: string;
  channelUserId: string;
  externalUserId: string;
  nickname: string;
  lastMessageAt: string | null;
  messageCount: number;
  status: number;
  createdAt: string;
  updatedAt: string;
  remark: string;
};

export type SystemSettings = {
  systemName: string;
  globalManualContact: string;
  globalDefaultFallbackReply: string;
  logRetentionDays: number;
};

export type PlatformPlan = {
  id: string;
  planCode: string;
  planName: string;
  features: Record<string, boolean>;
  limits: Record<string, number>;
  status: number;
  createdAt: string;
  updatedAt: string;
  remark: string;
};

export type PlatformTenant = {
  id: string;
  tenantName: string;
  tenantCode: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  allowedChannelTypes: string[];
  rateLimitPerMinute: number;
  status: number;
  adminUsers: Array<{
    id: string;
    username: string;
    displayName: string;
    status: number;
  }>;
  plan: PlatformPlan | null;
  subscription: {
    id: string;
    startedAt: string;
    expiredAt: string | null;
    status: number;
  } | null;
  usage: {
    botCount: number;
    channelCount: number;
    knowledgeBaseCount: number;
    faqCount: number;
    latestMessageAt: string | null;
  };
  createdAt: string;
  updatedAt: string;
  remark: string;
};

export type PlatformChatRecordSummary = {
  id: string;
  createdAt: string;
  channelName: string;
  botName: string;
  isSuccess: boolean;
  isFallback: boolean;
  isNeedHuman: boolean;
  fallbackType: string;
  failureReason: string;
  errorMessage: string;
  latencyMs: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
};
