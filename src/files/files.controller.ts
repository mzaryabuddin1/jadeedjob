import {
  BadRequestException,
  Controller,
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
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import {
  forbiddenError,
  unauthorizedError,
  validationError,
} from 'src/common/swagger-errors';
import { FilesService, PUBLIC_UPLOAD_MAX_BYTES } from './files.service';

const ALLOWED = /^(image\/(jpeg|png|webp|gif)|application\/pdf)$/;

@ApiTags('Files')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard)
@Controller('files')
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Post('upload')
  @ApiOperation({
    summary: 'Upload a public file (logo, photo, certificate)',
    description: [
      'JWT required. Multipart field `file`.',
      'Formats: JPG, PNG, WEBP, GIF, PDF. Maximum size: 10 MB.',
      '`fileUrl` is on the live API, for example `https://api.jobsloot.com/uploads/<file>`.',
      'Retry: a retry after a dropped connection uploads the file again and returns a new `fileUrl`. Keep the last successful URL. A failed attempt does not replace a file already saved on a profile or page.',
      'Orphan cleanup: a file that no profile, page, job, certificate, or chat message uses is deleted after 24 hours.',
      'Chat attachments use `POST /chat/attachments`. Personal and credential documents use `/users/me/documents` and `/users/me/credential-documents`. Those files stay private and are never given a public URL.',
    ].join('\n'),
  })
  @ApiOkResponse({
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string', example: 'File uploaded successfully' },
        fileName: { type: 'string', example: '1734000000000.png' },
        fileUrl: {
          type: 'string',
          example: 'https://api.jobsloot.com/uploads/1734000000000.png',
        },
      },
    },
  })
  @ApiResponse(validationError)
  @ApiResponse(unauthorizedError)
  @ApiResponse(forbiddenError)
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads',
        filename: (_req, file, callback) => {
          callback(null, `${Date.now()}${extname(file.originalname)}`);
        },
      }),
      limits: { files: 1, fileSize: PUBLIC_UPLOAD_MAX_BYTES },
      fileFilter: (_req, file, cb) => {
        if (!ALLOWED.test(file.mimetype)) {
          return cb(
            new BadRequestException('Upload a JPG, PNG, WEBP, GIF, or PDF file'),
            false,
          );
        }
        cb(null, true);
      },
    }),
  )
  async uploadFile(
    @UploadedFile() file: Express.Multer.File,
    @Req() req: any,
  ) {
    this.filesService.assertPublicUpload(file);
    const fileUrl = await this.filesService.remember(req.user.id, file.filename);
    return {
      message: 'File uploaded successfully',
      fileName: file.filename,
      fileUrl,
    };
  }
}
