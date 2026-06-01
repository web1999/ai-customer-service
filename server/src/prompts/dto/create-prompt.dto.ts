import { IsInt, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';

export class CreatePromptDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  promptName!: string;

  @IsString()
  @IsNotEmpty()
  systemPrompt!: string;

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
