import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class CreateKnowledgeFaqDto {
  @Type(() => BigInt)
  @IsOptional()
  categoryId?: bigint;

  @IsString()
  @IsNotEmpty()
  question!: string;

  @IsString()
  @IsNotEmpty()
  answer!: string;

  @IsString()
  @IsOptional()
  keywordText?: string;

  @Type(() => Number)
  @IsInt()
  @IsOptional()
  @Min(0)
  sortOrder?: number;

  @Type(() => Number)
  @IsInt()
  @IsOptional()
  status?: number;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  remark?: string;
}
