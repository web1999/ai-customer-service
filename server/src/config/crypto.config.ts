import { registerAs } from '@nestjs/config';

export const cryptoConfig = registerAs('crypto', () => ({
  encryptionKeyBase64: process.env.ENCRYPTION_KEY_BASE64 || ''
}));
