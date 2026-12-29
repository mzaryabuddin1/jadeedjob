import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import * as express from 'express';
import { join } from 'path';
import { setupSwagger } from './swagger/swagger.setup';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { PublicUploadUrlInterceptor } from './common/interceptors/public-upload-url.interceptor';

async function bootstrap() {
  // rawBody: the Mux webhook signature is computed over the exact request bytes
  const app = await NestFactory.create(AppModule, { rawBody: true });
  // Behind the live proxy, rate limits must key off the client, not the proxy.
  app.getHttpAdapter().getInstance().set('trust proxy', 1);

  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new PublicUploadUrlInterceptor());
  app.enableCors();
  app.use('/uploads', express.static(join(__dirname, '..', 'uploads')));
  app.use(express.static(join(__dirname, '..', 'public')));

  setupSwagger(app);

  await app.listen(3000, '0.0.0.0');
  console.log(`API running on http://localhost:3000`);
  console.log(`Swagger docs: http://localhost:3000/docs`);
  console.log(`Google login test: http://localhost:3000/google-login.html`);
}
bootstrap();
