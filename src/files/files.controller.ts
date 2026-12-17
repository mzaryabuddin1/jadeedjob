import {
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBody,
  ApiConsumes,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { FilesService } from './files.service';

@ApiTags('Files')
@Controller('files')
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Post('upload')
  @ApiOperation({
    summary: 'Upload a public file (logo, photo, attachment)',
    description: [
      '`fileUrl` is on the live API, for example `https://api.jobsloot.com/uploads/<file>`.',
      'A link that was saved earlier as `http://localhost:3000/uploads/...` is rewritten to that host when a public logo, photo, job picture, or post image is returned.',
      'Verification documents do not use this endpoint. They stay in private storage and are never given a public URL.',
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
  @UseInterceptors(FileInterceptor('file'))
  async uploadFile(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('No file provided');
    }

    const fileUrl = this.filesService.getFileUrl(file.filename);
    return {
      message: 'File uploaded successfully',
      fileName: file.filename,
      fileUrl,
    };
  }
}
