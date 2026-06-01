import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsOptional, IsString, Max, Min } from 'class-validator';

export class FaqSearchDto {
  @IsString()
  @IsNotEmpty()
  botId!: string;

  @IsString()
  @IsNotEmpty()
  keyword!: string;

  @Type(() => Number)
  @IsInt()
  @IsOptional()
  @Min(1)
  @Max(20)
  topK?: number;
}
