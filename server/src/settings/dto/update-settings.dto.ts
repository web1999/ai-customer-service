import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class UpdateSettingsDto {
  @IsString()
  @IsOptional()
  @MaxLength(100)
  systemName?: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  globalManualContact?: string;

  @IsString()
  @IsOptional()
  globalDefaultFallbackReply?: string;

  @Type(() => Number)
  @IsInt()
  @IsOptional()
  @Min(1)
  logRetentionDays?: number;
}
