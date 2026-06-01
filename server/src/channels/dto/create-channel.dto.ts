import { Type } from 'class-transformer';
import { IsArray, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateChannelDto {
  @IsString()
  @IsOptional()
  tenantId?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  channelName!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  channelKey!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  channelType!: string;

  @IsString()
  @IsOptional()
  @MaxLength(128)
  appId?: string;

  @IsString()
  @IsOptional()
  appSecret?: string;

  @IsString()
  @IsOptional()
  token?: string;

  @IsString()
  @IsOptional()
  encodingAesKey?: string;

  @IsString()
  @IsOptional()
  botId?: string;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  callbackUrl?: string;

  @IsArray()
  @IsString({ each: true })
  @MaxLength(200, { each: true })
  @IsOptional()
  allowedOrigins?: string[];

  @IsString()
  @IsOptional()
  @MaxLength(100)
  widgetTitle?: string;

  @IsString()
  @IsOptional()
  @MaxLength(32)
  widgetPrimaryColor?: string;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  widgetWelcomeMessage?: string;

  @Type(() => Number)
  @IsInt()
  @IsOptional()
  status?: number;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  remark?: string;
}
