import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  StreamableFile,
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
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { DocumentsService } from './documents.service';

const upload = FileInterceptor('file', {
  storage: memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

@ApiTags('Documents')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard)
@Controller('users/me')
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Post('documents')
  @ApiOperation({
    summary: 'Upload a private personal document',
    description:
      'Multipart field `file` (PDF, JPG, PNG, or WEBP, max 10 MB). Optional `title`. The file is private: the response has no public URL. Download it with `GET /users/me/documents/{id}/file` and the owner JWT. Other accounts receive 404.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
        title: { type: 'string', example: 'CNIC' },
      },
    },
  })
  @UseInterceptors(upload)
  addPersonal(
    @UploadedFile() file: Express.Multer.File,
    @Body() body: { title?: string },
    @Req() req: any,
  ) {
    return this.documents.addPersonal(req.user.id, file, body?.title);
  }

  @Get('documents')
  @ApiOperation({ summary: 'List my private personal documents' })
  listPersonal(@Req() req: any) {
    return this.documents.listPersonal(req.user.id);
  }

  @Get('documents/:id/file')
  @ApiOperation({ summary: 'Download one of my personal documents' })
  async personalFile(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: any,
  ) {
    const file = await this.documents.personalFile(req.user.id, id);
    return new StreamableFile(file.stream, {
      type: file.mimeType,
      disposition: `inline; filename="${file.originalName.replace(/"/g, '')}"`,
    });
  }

  @Delete('documents/:id')
  @ApiOperation({ summary: 'Delete one of my personal documents' })
  removePersonal(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.documents.removePersonal(req.user.id, id);
  }

  @Post('credential-documents')
  @ApiOperation({
    summary: 'Upload a document for an education, experience, or certification row',
    description:
      'Multipart: `file`, `recordType` (`education` | `experience` | `certification`), `recordId`. The row must belong to the signed-in user. Private, same as personal documents.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file', 'recordType', 'recordId'],
      properties: {
        file: { type: 'string', format: 'binary' },
        recordType: {
          type: 'string',
          enum: ['education', 'experience', 'certification'],
        },
        recordId: { type: 'number', example: 5 },
      },
    },
  })
  @UseInterceptors(upload)
  addCredential(
    @UploadedFile() file: Express.Multer.File,
    @Body() body: { recordType: string; recordId: string },
    @Req() req: any,
  ) {
    return this.documents.addCredential(
      req.user.id,
      body.recordType,
      Number(body.recordId),
      file,
    );
  }

  @Get('credential-documents')
  @ApiOperation({ summary: 'List my credential documents' })
  @ApiQuery({ name: 'recordType', required: false, enum: ['education', 'experience', 'certification'] })
  @ApiQuery({ name: 'recordId', required: false, type: Number })
  listCredentials(
    @Req() req: any,
    @Query('recordType') recordType?: string,
    @Query('recordId') recordId?: string,
  ) {
    return this.documents.listCredentials(
      req.user.id,
      recordType,
      recordId ? Number(recordId) : undefined,
    );
  }

  @Get('credential-documents/:id/file')
  @ApiOperation({ summary: 'Download one credential document' })
  async credentialFile(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: any,
  ) {
    const file = await this.documents.credentialFile(req.user.id, id);
    return new StreamableFile(file.stream, {
      type: file.mimeType,
      disposition: `inline; filename="${file.originalName.replace(/"/g, '')}"`,
    });
  }

  @Patch('credential-documents/:id')
  @ApiOperation({
    summary: 'Replace a credential document',
    description: 'Multipart field `file`. The previous file is deleted.',
  })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(upload)
  replaceCredential(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: any,
  ) {
    return this.documents.replaceCredential(req.user.id, id, file);
  }

  @Delete('credential-documents/:id')
  @ApiOperation({ summary: 'Delete a credential document' })
  removeCredential(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.documents.removeCredential(req.user.id, id);
  }
}
