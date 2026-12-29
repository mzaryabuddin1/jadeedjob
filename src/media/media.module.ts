import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MediaFile } from './media-file.entity';
import { Post } from 'src/posts/entities/post.entity';
import { MediaService } from './media.service';
import { MediaController } from './media.controller';
import { MuxService } from './mux.service';
import { MuxWebhookController } from './mux-webhook.controller';

@Module({
  imports: [TypeOrmModule.forFeature([MediaFile, Post])],
  controllers: [MediaController, MuxWebhookController],
  providers: [MediaService, MuxService],
  exports: [MediaService],
})
export class MediaModule {}
