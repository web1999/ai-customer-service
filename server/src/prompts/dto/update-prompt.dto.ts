import { IsInt, IsOptional, IsString, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';

export class UpdatePromptDto {
  @IsString()
  @IsOptional()
  @MaxLength(100)
  promptName?: string;

  @IsString()
  @IsOptional()
  systemPrompt?: string;

  @IsString()
  @IsOptional()
  replyStyle?: string;

  @IsString()
  @IsOptional()
  forbiddenRule?: string;

  @IsString()
  @IsOptional()
  fallbackRule?: string;

  @Type(() => Number)
  @IsInt()
  @IsOptional()
  status?: number;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  remark?: string;
}
