import { Body, Controller, Get, HttpException, Post, Query, Req, Res } from '@nestjs/common';
import { Request, Response } from 'express';
import { SendWebMessageDto } from './dto/send-web-message.dto';
import { WebChatConfigDto } from './dto/web-chat-config.dto';
import { WebChatService } from './web-chat.service';

@Controller('public/web-chat')
export class WebChatController {
  constructor(private readonly webChatService: WebChatService) {}

  @Get('config')
  config(@Query() query: WebChatConfigDto, @Req() request: Request) {
    return this.webChatService.getConfig(query.channelKey, this.readOrigin(request));
  }

  @Post('messages/stream')
  async streamMessage(
    @Body() dto: SendWebMessageDto,
    @Req() request: Request,
    @Res() response: Response
  ) {
    const abortController = new AbortController();
    const abort = () => abortController.abort();
    let hasSentDelta = false;
    response.on('close', abort);

    this.prepareSseResponse(response);
    this.writeEvent(response, 'start', { ok: true });

    try {
      const result = await this.webChatService.streamMessage(dto, {
        origin: this.readOrigin(request),
        signal: abortController.signal,
        onDelta: (text) => {
          hasSentDelta = true;
          this.writeEvent(response, 'delta', { text });
        }
      });

      this.writeEvent(response, 'done', {
        recordId: result.recordId,
        recordPersisted: result.recordPersisted ?? true,
        isFallback: result.isFallback,
        needHuman: result.needHuman,
        fallbackType: result.fallbackType,
        errorMessage: result.errorMessage,
        latencyMs: result.latencyMs,
        tokenUsage: result.tokenUsage
      });
    } catch (error) {
      if (!abortController.signal.aborted) {
        if (hasSentDelta) {
          this.writeEvent(response, 'done', {
            recordId: '',
            recordPersisted: false,
            isFallback: false,
            needHuman: false,
            fallbackType: 'technical_error',
            errorMessage: '回复已生成，但收尾处理失败',
            latencyMs: 0,
            tokenUsage: {
              promptTokens: 0,
              completionTokens: 0,
              totalTokens: 0
            }
          });
        } else {
          this.writeEvent(response, 'error', { message: this.toPublicErrorMessage(error) });
        }
      }
    } finally {
      response.off('close', abort);
      response.end();
    }
  }

  private prepareSseResponse(response: Response) {
    response.status(200);
    response.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    response.setHeader('Cache-Control', 'no-cache, no-transform');
    response.setHeader('Connection', 'keep-alive');
    response.setHeader('X-Accel-Buffering', 'no');
    response.flushHeaders();
  }

  private writeEvent(response: Response, event: string, data: unknown) {
    if (response.writableEnded) {
      return;
    }

    response.write(`event: ${event}\n`);
    response.write(`data: ${JSON.stringify(data)}\n\n`);
  }

  private readOrigin(request: Request) {
    const origin = this.readHeader(request.headers.origin);
    if (origin) {
      return origin;
    }

    return this.readHeader(request.headers.referer);
  }

  private readHeader(value: string | string[] | undefined) {
    if (Array.isArray(value)) {
      return value[0] || '';
    }

    return value || '';
  }

  private toPublicErrorMessage(error: unknown) {
    if (error instanceof HttpException) {
      const response = error.getResponse();
      if (typeof response === 'string') {
        return response;
      }
      if (typeof response === 'object' && response && 'message' in response) {
        const message = (response as { message: string | string[] }).message;
        return Array.isArray(message) ? message.join('; ') : message;
      }
    }

    return '当前客服暂时不可用，请稍后再试。';
  }
}
