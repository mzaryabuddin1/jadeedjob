import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { diskStorage } from 'multer';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import {
  MEDIA_DIR,
  MULTER_HARD_LIMIT,
  MediaService,
  allowedMimeTypes,
  extensionFor,
} from './media.service';

/**
 * Step 1 of publishing a post/reel: upload each image or video here, then
 * send the returned `id`s in `POST /posts`.
 */
@ApiTags('Media')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard)
@Throttle({ default: { limit: 60, ttl: 60000 } })
@Controller('media')
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Post('upload')
  @ApiOperation({
    summary: 'Upload an image or video for a post / reel',
    description: [
      'Multipart field `file`. Images: JPG, PNG, WEBP, GIF (max 10 MB). Videos: MP4, MOV, WEBM (max 100 MB). The real file content is checked, not only its name.',
      'Returns `{ id, kind, url, mimeType, size }`. `url` is `https://api.jobsloot.com/uploads/media/<file>`. Send the `id` in `mediaIds` of `POST /posts` (a reel needs exactly one video; send an image id as `thumbnailMediaId` for the cover).',
      'Retry: a retry uploads the file again and returns a new `id`. Keep the last successful id. A failed attempt does not change a file already attached to a post.',
      'Orphan cleanup: files that no post uses within 24 hours are deleted automatically. Videos support seeking (HTTP range requests).',
      'Reels and videos: prefer `POST /media/video-upload` (streamed HLS from Mux, loads smoothly on slow networks). This endpoint stores the video as a plain MP4 on our server and is kept for images and as a fallback.',
    ].join('\n'),
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: MEDIA_DIR,
        filename: (req: any, file, cb) =>
          cb(
            null,
            `${req.user?.id ?? 0}-${Date.now()}-${Math.round(Math.random() * 1e9)}${extensionFor(file.mimetype)}`,
          ),
      }),
      fileFilter: (_req, file, cb) => {
        if (!allowedMimeTypes().includes(file.mimetype)) {
          return cb(
            new BadRequestException(
              'Only JPG, PNG, WEBP, GIF images and MP4, MOV, WEBM videos are allowed',
            ),
            false,
          );
        }
        cb(null, true);
      },
      limits: { files: 1, fileSize: MULTER_HARD_LIMIT },
    }),
  )
  upload(@UploadedFile() file: Express.Multer.File, @Req() req: any) {
    if (!file) throw new BadRequestException('No file provided (field: file)');
    return this.media.register(req.user.id, file);
  }

  @Post('video-upload')
  @ApiOperation({
    summary: 'Start a streamed video upload (recommended for reels and videos)',
    description: [
      'Step 1: call this. Returns `{ id, status: "processing", uploadUrl }`.',
      'Step 2: the app uploads the video file straight to `uploadUrl` with an HTTP `PUT` (raw file body, no auth header, no multipart). It never passes through our server, so large videos are fast and do not load the API.',
      'Step 3: poll `GET /media/{id}` every 2-3 seconds until `status` is `ready` (or `errored`, with `errorMessage`). When ready the file has `url` (HLS playlist .m3u8, plays on ExoPlayer/AVPlayer/video_player), `thumbnailUrl` (first frame) and `durationMs`.',
      'Step 4: send the `id` in `mediaIds` of `POST /posts` as usual. A video that is not `ready` is refused there. Unused videos are deleted after 24 hours.',
      'Videos longer than 5 minutes (env `MEDIA_MAX_VIDEO_SECONDS`) are rejected; a reel is at most 180 seconds. Max 10 unfinished videos per hour per user. 503 when the server has no Mux keys.',
    ].join('\n'),
  })
  createVideoUpload(@Req() req: any) {
    return this.media.createVideoUpload(req.user.id);
  }

  @Get(':id')
  @Throttle({ default: { limit: 120, ttl: 60000 } })
  @ApiOperation({
    summary: 'Status of one of my uploaded files (poll while a video is processing)',
    description:
      'Returns `{ id, kind, url, mimeType, size, provider, status: processing|ready|errored, durationMs, thumbnailUrl, errorMessage }`. For a streamed video that is still processing this also asks Mux, so it works even when the webhook cannot reach the server.',
  })
  getOne(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.media.getMine(req.user.id, id);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Delete an uploaded file that no live post uses',
  })
  remove(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.media.deleteUnused(req.user.id, id);
  }
}
