import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

const CIPHER_ALGORITHM = 'aes-256-gcm';
const CIPHER_VERSION = 'v1';
const IV_LENGTH = 12;

@Injectable()
export class CryptoService {
  constructor(private readonly configService: ConfigService) {}

  encrypt(plainText: string) {
    if (!plainText) {
      return '';
    }

    const iv = randomBytes(IV_LENGTH);
    const cipher = createCipheriv(CIPHER_ALGORITHM, this.getKey(), iv);
    const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();

    return [
      CIPHER_VERSION,
      iv.toString('base64'),
      authTag.toString('base64'),
      encrypted.toString('base64')
    ].join(':');
  }

  decrypt(cipherText: string) {
    if (!cipherText) {
      return '';
    }

    const [version, ivText, authTagText, encryptedText] = cipherText.split(':');
    if (version !== CIPHER_VERSION || !ivText || !authTagText || !encryptedText) {
      throw new InternalServerErrorException('密文格式不正确');
    }

    const decipher = createDecipheriv(
      CIPHER_ALGORITHM,
      this.getKey(),
      Buffer.from(ivText, 'base64')
    );
    decipher.setAuthTag(Buffer.from(authTagText, 'base64'));

    return Buffer.concat([
      decipher.update(Buffer.from(encryptedText, 'base64')),
      decipher.final()
    ]).toString('utf8');
  }

  private getKey() {
    const keyText = this.configService.get<string>('crypto.encryptionKeyBase64');
    if (!keyText) {
      throw new InternalServerErrorException('缺少 ENCRYPTION_KEY_BASE64 配置');
    }

    const key = Buffer.from(keyText, 'base64');
    if (key.length !== 32) {
      throw new InternalServerErrorException('ENCRYPTION_KEY_BASE64 必须是 32 字节 base64 密钥');
    }

    return key;
  }
}
