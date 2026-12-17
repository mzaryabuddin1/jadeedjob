import { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
export declare class PublicUploadUrlInterceptor implements NestInterceptor {
    intercept(_context: ExecutionContext, next: CallHandler): import("rxjs").Observable<any>;
}
