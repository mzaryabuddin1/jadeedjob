import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    // Socket errors must not be turned into an HTTP response. Doing that
    // closed the chat connection and the next REST call failed.
    if (host.getType() !== 'http') {
      this.logger.error(
        `Non-HTTP ${host.getType()} error`,
        exception instanceof Error ? exception.stack : String(exception),
      );
      return;
    }

    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    if (response.headersSent) return;

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] | Record<string, any> =
      'Internal server error';
    let error = 'Internal Server Error';
    let details: any = undefined;
    let errors: unknown;
    let code: string | undefined;
    let field: string | undefined;
    let nextChangeAt: string | undefined;
    let pages: unknown;
    let retryAfter: number | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') {
        message = body;
        error = exception.name;
      } else if (body && typeof body === 'object') {
        const obj = body as Record<string, any>;
        message = obj.message ?? obj.error ?? body;
        error = obj.error ?? exception.name;
        if (Array.isArray(obj.errors)) {
          errors = obj.errors;
          details = obj.errors;
        } else if (obj.errors) details = obj.errors;
        if (typeof obj.code === 'string') code = obj.code;
        if (typeof obj.field === 'string') field = obj.field;
        if (typeof obj.nextChangeAt === 'string') nextChangeAt = obj.nextChangeAt;
        if (Array.isArray(obj.pages)) pages = obj.pages;
        if (Number.isFinite(Number(obj.retryAfter))) {
          retryAfter = Math.max(1, Math.ceil(Number(obj.retryAfter)));
        }
      }
    } else if (
      exception &&
      typeof exception === 'object' &&
      (exception as { name?: string }).name === 'MulterError'
    ) {
      const err = exception as { code?: string; message?: string };
      status = HttpStatus.BAD_REQUEST;
      error = 'Bad Request';
      message =
        err.code === 'LIMIT_FILE_SIZE'
          ? 'The file is larger than the allowed size'
          : err.message || 'The file could not be uploaded';
    } else if (exception && typeof exception === 'object') {
      const err = exception as any;
      // TypeORM QueryFailedError, driver errors, etc.
      message =
        err.sqlMessage ||
        err.driverError?.message ||
        err.message ||
        String(exception);
      error = err.name || err.code || 'Error';
      details = {
        code: err.code ?? err.driverError?.code,
      };
      // Drop empty detail keys
      Object.keys(details).forEach((k) => {
        if (details[k] == null) delete details[k];
      });
      if (!Object.keys(details).length) details = undefined;
    } else {
      message = String(exception);
    }

    this.logger.error(
      `${request.method} ${request.url} → ${status}`,
      exception instanceof Error ? exception.stack : String(exception),
    );

    if (status === 404 && typeof message === 'string' && message.startsWith('Cannot ')) {
      message = 'Not found';
    }

    if (status === 429) {
      const header = Number(response.getHeader('Retry-After'));
      if (!retryAfter && Number.isFinite(header) && header > 0) {
        retryAfter = Math.ceil(header);
      }
      if (!retryAfter) retryAfter = 60;
      response.setHeader('Retry-After', String(retryAfter));
    }

    response.status(status).json({
      statusCode: status,
      error,
      message,
      ...(retryAfter ? { retryAfter } : {}),
      ...(code ? { code } : {}),
      ...(field ? { field } : {}),
      ...(errors ? { errors } : {}),
      ...(details ? { details } : {}),
      ...(nextChangeAt ? { nextChangeAt } : {}),
      ...(pages ? { pages } : {}),
      path: request.url,
      timestamp: new Date().toISOString(),
    });
  }
}
