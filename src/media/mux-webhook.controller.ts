import {
  Body,
  Controller,
  Headers,
  HttpCode,
  Post,
  RawBodyRequest,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request } from 'express';
import { MediaService } from './media.service';
import { MuxService } from './mux.service';

/** Called by Mux, never by the app. Public route, protected by the signature. */
@ApiTags('Webhooks')
@SkipThrottle()
@Controller('webhooks')
export class MuxWebhookController {
  constructor(
    private readonly mux: MuxService,
    private readonly media: MediaService,
  ) {}

  @Post('mux')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Mux webhook (video ready / failed). Called by Mux only',
    description:
      'Set this URL in the Mux dashboard (Settings > Webhooks) to `https://api.jobsloot.com/webhooks/mux` and put the signing secret in `MUX_WEBHOOK_SECRET`. Requests without a valid `Mux-Signature` get 401.',
  })
  async receive(
    @Req() req: RawBodyRequest<Request>,
    @Headers('mux-signature') signature: string | undefined,
    @Body() body: { type?: string; data?: unknown },
  ) {
    if (!this.mux.verifyWebhook(req.rawBody, signature)) {
      throw new UnauthorizedException('Invalid webhook signature');
    }
    await this.media.handleMuxEvent(body);
    return { received: true };
  }
}
