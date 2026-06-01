import { registerAs } from '@nestjs/config';

export const appConfig = registerAs('app', () => ({
  port: Number(process.env.SERVER_PORT || 3000),
  globalPrefix: process.env.SERVER_GLOBAL_PREFIX || 'api',
  corsOrigin: process.env.CORS_ORIGIN || '*'
}));
