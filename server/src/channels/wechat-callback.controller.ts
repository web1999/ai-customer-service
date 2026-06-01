import { Body, Controller, Get, Param, Post, Query, Res } from '@nestjs/common';
import { Response } from 'express';
import { XMLParser } from 'fast-xml-parser';
import { ChatService } from '../chat/chat.service';
import { ChannelsService, WechatCallbackChannel } from './channels.service';

type WechatQuery = Record<string, string | string[] | undefined>;

type WechatMessage = {
  toUserName: string;
  fromUserName: string;
  msgType: string;
  content: string;
  msgId: string;
};

@Controller('channels/wechat')
export class WechatCallbackController {
  private readonly xmlParser = new XMLParser({
    ignoreAttributes: true,
    parseTagValue: false,
    parseAttributeValue: false,
    trimValues: true
  });

  constructor(
    private readonly channelsService: ChannelsService,
    private readonly chatService: ChatService
  ) { }

  @Get(':channelKey/callback')
  async verifyUrl(
    @Param('channelKey') channelKey: string,
    @Query() query: WechatQuery,
    @Res() response: Response
  ) {
    const channel = await this.verifySignature(channelKey, query);
    const echoText = this.readQueryValue(query.echostr);

    if (!channel || !echoText) {
      return response.status(403).type('text/plain').send('invalid signature');
    }

    return response.type('text/plain').send(echoText);
  }

  @Post(':channelKey/callback')
  async receiveMessage(
    @Param('channelKey') channelKey: string,
    @Query() query: WechatQuery,
    @Body() rawBody: string,
    @Res() response: Response
  ) {
    const channel = await this.verifySignature(channelKey, query);
    if (!channel) {
      return response.status(403).type('text/plain').send('invalid signature');
    }

    const message = this.parseMessage(rawBody);
    if (!message) {
      return response.type('text/plain').send('success');
    }

    void this.sendCustomerReply(channel, message);
    return response.type('text/plain').send('success');
  }

  private async verifySignature(channelKey: string, query: WechatQuery) {
    const signature = this.readQueryValue(query.signature);
    const timestamp = this.readQueryValue(query.timestamp);
    const nonce = this.readQueryValue(query.nonce);

    if (!signature || !timestamp || !nonce) {
      return null;
    }

    try {
      return await this.channelsService.verifyWechatSignature(channelKey, {
        signature,
        timestamp,
        nonce
      });
    } catch {
      return null;
    }
  }

  private parseMessage(rawBody: unknown): WechatMessage | null {
    if (typeof rawBody !== 'string' || !rawBody.trim()) {
      return null;
    }

    let xml: Record<string, unknown> | undefined;
    try {
      const parsed = this.xmlParser.parse(rawBody) as { xml?: Record<string, unknown> };
      xml = parsed.xml;
      if (!xml) {
        return null;
      }
    } catch {
      return null;
    }

    return {
      toUserName: this.readXmlValue(xml.ToUserName),
      fromUserName: this.readXmlValue(xml.FromUserName),
      msgType: this.readXmlValue(xml.MsgType),
      content: this.readXmlValue(xml.Content),
      msgId: this.readXmlValue(xml.MsgId)
    };
  }

  private async sendCustomerReply(channel: WechatCallbackChannel, message: WechatMessage) {
    try {
      const reply = await this.buildReply(channel, message);
      await this.channelsService.sendWechatCustomerText(channel, message.fromUserName, reply);
    } catch (error) {
      console.error('[WechatCallbackController] Failed to send customer reply:', this.sanitizeError(error));
    }
  }

  private async buildReply(channel: WechatCallbackChannel, message: WechatMessage) {
    if (!message.toUserName || !message.fromUserName) {
      return '消息格式不正确，请稍后再试。';
    }

    if (message.msgType !== 'text') {
      return '当前仅支持文本消息，请发送文字问题。';
    }

    if (!message.content.trim()) {
      return '请发送文字问题。';
    }

    if (!channel.botId) {
      return '当前渠道未绑定机器人，请稍后再试。';
    }

    try {
      const result = await this.chatService.reply({
        botId: channel.botId.toString(),
        channelId: channel.id.toString(),
        externalUserId: message.fromUserName,
        externalMessageId: message.msgId,
        message: message.content
      });

      return result.reply;
    } catch {
      return '当前客服暂时不可用，请稍后再试。';
    }
  }

  private buildTextReplyXml(params: {
    toUserName: string;
    fromUserName: string;
    content: string;
  }) {
    return [
      '<xml>',
      `<ToUserName><![CDATA[${this.wrapCdata(params.toUserName)}]]></ToUserName>`,
      `<FromUserName><![CDATA[${this.wrapCdata(params.fromUserName)}]]></FromUserName>`,
      `<CreateTime>${Math.floor(Date.now() / 1000)}</CreateTime>`,
      '<MsgType><![CDATA[text]]></MsgType>',
      `<Content><![CDATA[${this.wrapCdata(params.content)}]]></Content>`,
      '</xml>'
    ].join('');
  }

  private sanitizeError(error: unknown) {
    const message = error instanceof Error ? error.message : '微信客服消息发送失败';
    return message.replace(/Bearer\s+[^\s]+/gi, 'Bearer ***').slice(0, 500);
  }

  private readQueryValue(value: string | string[] | undefined) {
    if (Array.isArray(value)) {
      return value[0] || '';
    }

    return value || '';
  }

  private readXmlValue(value: unknown): string {
    if (value === null || value === undefined) {
      return '';
    }
    if (Array.isArray(value)) {
      return this.readXmlValue(value[0]);
    }
    if (typeof value === 'object' && '#text' in value) {
      return String((value as { '#text': unknown })['#text']);
    }

    return String(value);
  }

  private wrapCdata(value: string) {
    return value.replaceAll(']]>', ']]]]><![CDATA[>');
  }
}
