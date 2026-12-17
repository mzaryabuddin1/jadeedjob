import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { map } from 'rxjs/operators';
import { rewritePublicUploads } from '../public-url';

/** Every public JSON response uses the live /uploads host. Private files are not URLs. */
@Injectable()
export class PublicUploadUrlInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler) {
    return next.handle().pipe(map((data) => rewritePublicUploads(data)));
  }
}
