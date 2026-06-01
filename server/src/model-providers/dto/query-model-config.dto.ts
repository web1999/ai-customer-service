import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class QueryModelConfigDto {
  @Type(() => Number)
  @IsInt()
  @IsOptional()
  @Min(1)
  page = 1;

  @Type(() => Number)
  @IsInt()
  @IsOptional()
  @Min(1)
  @Max(100)
  pageSize = 20;

  @IsString()
  @IsOptional()
  keyword?: string;

  @IsString()
  @IsOptional()
  modelUsage?: string;

  @Type(() => Number)
  @IsInt()
  @IsOptional()
  status?: number;

  @Type(() => Boolean)
  @IsBoolean()
  @IsOptional()
  isDefault?: boolean;
}
