import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength
} from 'class-validator';

export class UpdateBotDto {
  @IsString()
  @IsOptional()
  @MaxLength(100)
  botName?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  welcomeMessage?: string;

  @IsString()
  @IsOptional()
  defaultReply?: string;

  @IsString()
  @IsOptional()
  manualContact?: string;

  @IsString()
  @IsOptional()
  fallbackReply?: string;

  @IsString()
  @IsOptional()
  modelId?: string | null;

  @IsString()
  @IsOptional()
  promptId?: string | null;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  knowledgeBaseIds?: string[];

  @IsString()
  @IsOptional()
  @MaxLength(32)
  replyMode?: string;

  @IsString()
  @IsOptional()
  @IsIn(['fallback_only', 'ai_allowed'])
  unknownAnswerMode?: string;

  @IsBoolean()
  @IsOptional()
  isAiEnabled?: boolean;

  @Type(() => Number)
  @IsInt()
  @IsOptional()
  status?: number;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  remark?: string;
}
