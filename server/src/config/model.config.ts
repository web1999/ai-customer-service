import { registerAs } from '@nestjs/config';

export const modelConfig = registerAs('model', () => ({
  defaultTimeoutMs: Number(process.env.MODEL_DEFAULT_TIMEOUT_MS || 60000)
}));
