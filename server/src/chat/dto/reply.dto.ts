import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class ChatReplyDto {
  @IsString()
  @IsNotEmpty()
  botId!: string;

  @IsString()
  @IsOptional()
  channelId?: string;

  @IsString()
  @IsOptional()
  @MaxLength(128)
  externalUserId?: string;

  @IsString()
  @IsOptional()
  @MaxLength(128)
  externalMessageId?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  message!: string;
}
