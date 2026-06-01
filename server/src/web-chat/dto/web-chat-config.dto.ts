import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class WebChatConfigDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  channelKey!: string;
}
