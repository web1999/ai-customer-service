import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min
} from 'class-validator';

export class CreateModelConfigDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  configName!: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  providerName?: string;

  @IsString()
  @IsOptional()
  @MaxLength(64)
  providerType?: string;

  @IsString()
  @IsOptional()
  @MaxLength(32)
  modelUsage?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  baseUrl!: string;

  @IsString()
  @IsOptional()
  apiKey?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  modelName!: string;

  @Type(() => Number)
  @IsInt()
  @IsOptional()
  @Min(0)
  embeddingDimension?: number;

  @Type(() => Number)
  @IsNumber()
  @IsOptional()
  @Min(0)
  @Max(2)
  temperature?: number;

  @Type(() => Number)
  @IsInt()
  @IsOptional()
  @Min(1)
  maxTokens?: number;

  @Type(() => Number)
  @IsInt()
  @IsOptional()
  @Min(1000)
  timeoutMs?: number;

  @IsBoolean()
  @IsOptional()
  isDefault?: boolean;

  @Type(() => Number)
  @IsInt()
  @IsOptional()
  status?: number;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  remark?: string;
}
