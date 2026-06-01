import { Type } from 'class-transformer';
import { IsInt, IsIn } from 'class-validator';

export class UpdateStatusDto {
  @Type(() => Number)
  @IsInt()
  @IsIn([0, 1])
  status!: number;
}
