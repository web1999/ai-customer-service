import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class QueryBotDto {
  @IsString()
  @IsOptional()
  tenantId?: string;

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
  replyMode?: string;

  @Type(() => Number)
  @IsInt()
  @IsOptional()
  status?: number;
}
