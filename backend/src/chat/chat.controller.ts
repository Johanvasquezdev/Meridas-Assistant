import { Body, Controller, Get, HttpCode, HttpException, HttpStatus, Logger, Param, Post, Req, Res, UseGuards } from '@nestjs/common';
import { Request, Response } from 'express';
import { Observable } from 'rxjs';
import { CurrentTenant } from '../auth/decorators/current-tenant.decorator';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';
import { TenantRateLimitGuard } from '../auth/guards/tenant-rate-limit.guard';
import { ChatService } from './chat.service';
import { ChatRequestDto } from './dto/chat-request.dto';

type AuthenticatedRequest = Request & {
  user: {
    userId: string;
    tenantId: string;
  };
};

// Guards execute in order: Clerk first (authenticates + attaches tenantId),
// then rate limit (reads tenantId to enforce per-tenant throttling).
@UseGuards(ClerkAuthGuard, TenantRateLimitGuard)
@Controller('chat')
export class ChatController {
  private readonly logger = new Logger(ChatController.name);

  constructor(private readonly chatService: ChatService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  sendMessage(
    @CurrentTenant() tenantId: string,
    @Req() req: AuthenticatedRequest,
    @Body() dto: ChatRequestDto,
  ) {
    return this.chatService.sendMessage({
      tenantId,
      userId: req.user.userId,
      message: dto.message,
      conversationId: dto.conversationId,
      mode: dto.mode,
    });
  }

  @Post('stream')
  @HttpCode(HttpStatus.OK)
  async streamMessage(
    @CurrentTenant() tenantId: string,
    @Req() req: AuthenticatedRequest,
    @Res() res: Response,
    @Body() dto: ChatRequestDto,
  ) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // Disable buffering in Nginx if present

    const sendEvent = (data: object) => {
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    try {
      await this.chatService.streamMessage({
        tenantId,
        userId: req.user.userId,
        message: dto.message,
        conversationId: dto.conversationId,
        mode: dto.mode,
        onToken: (token) => {
          sendEvent({ type: 'token', content: token });
        },
        onDone: (result) => {
          sendEvent({
            type: 'done',
            conversationId: result.conversationId,
            context: result.context,
            decisionState: result.decisionState,
            missingEvidenceGap: result.missingEvidenceGap,
            evaluations: result.evaluations,
            usage: result.usage,
          });
          res.end();
        },
        onError: (error) => {
          const failure = this.safeStreamError(error);
          this.logger.warn('Chat stream ended: ' + failure.code);
          sendEvent(failure);
          res.end();
        },
      });
    } catch (error) {
      const failure = this.safeStreamError(error);
      this.logger.warn('Chat stream ended: ' + failure.code);
      sendEvent(failure);
      res.end();
    }
  }

  private safeStreamError(error: unknown): { type: 'error'; status: number; code: string } {
    if (error instanceof HttpException) {
      const response = error.getResponse();
      const code = typeof response === 'object' && 'code' in response ? response.code : undefined;
      if (code === 'NO_DOCUMENTS' || code === 'NO_READY_DOCUMENTS') return { type: 'error', status: 422, code };
      if (error.getStatus() === 429) return { type: 'error', status: 429, code: 'AI_RATE_LIMIT' };
      if ([400, 404].includes(error.getStatus())) return { type: 'error', status: error.getStatus(), code: 'INVALID_INQUIRY' };
    }
    const status = (error as { status?: number; statusCode?: number })?.status ?? (error as { statusCode?: number })?.statusCode;
    if (status === 429) return { type: 'error', status: 429, code: 'AI_RATE_LIMIT' };
    return { type: 'error', status: 503, code: 'AI_PROVIDER_UNAVAILABLE' };
  }

  @Get('conversations')
  getConversations(
    @CurrentTenant() tenantId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.chatService.getConversations(tenantId, req.user.userId);
  }

  @Get('conversations/:id/messages')
  getMessages(
    @CurrentTenant() tenantId: string,
    @Param('id') id: string,
  ) {
    return this.chatService.getConversationMessages(tenantId, id);
  }
}
