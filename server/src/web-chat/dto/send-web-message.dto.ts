import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class SendWebMessageDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  channelKey!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  visitorId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  message!: string;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  pageUrl?: string;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  referrer?: string;
}
