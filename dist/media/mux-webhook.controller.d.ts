import { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { MediaService } from './media.service';
import { MuxService } from './mux.service';
export declare class MuxWebhookController {
    private readonly mux;
    private readonly media;
    constructor(mux: MuxService, media: MediaService);
    receive(req: RawBodyRequest<Request>, signature: string | undefined, body: {
        type?: string;
        data?: unknown;
    }): Promise<{
        received: boolean;
    }>;
}
