import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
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
  ApiTags,
} from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import * as jwt from 'jsonwebtoken';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { SupportService } from './support.service';

const upload = FileInterceptor('file', {
  storage: memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

@ApiTags('Support')
@Controller('support')
export class SupportController {
  constructor(private readonly support: SupportService) {}

  @Get('contact-info')
  @ApiOperation({
    summary: 'Support contact details',
    description:
      'Public. Values come from `SUPPORT_EMAIL`, `SUPPORT_PHONE`, `SUPPORT_WHATSAPP`, and `SUPPORT_HOURS`. A field is `null` when that contact is not configured.',
  })
  contactInfo() {
    return this.support.contactInfo();
  }

  @Post('contact-messages')
  @ApiOperation({
    summary: 'Send a Contact Us message',
    description:
      'Public. JWT is optional; when sent, the message is linked to that account. Body: `name`, `email`, `message`, optional `phone`.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['name', 'email', 'message'],
      properties: {
        name: { type: 'string', example: 'Ali Khan' },
        email: { type: 'string', example: 'ali@example.com' },
        phone: { type: 'string', nullable: true },
        message: { type: 'string', example: 'I cannot update my phone number.' },
      },
    },
  })
  contactMessage(@Req() req: any, @Body() body: any) {
    const name = String(body?.name ?? '').trim();
    const email = String(body?.email ?? '').trim();
    const message = String(body?.message ?? '').trim();
    if (!name || !email || !message) {
      throw new BadRequestException('name, email, and message are required');
    }
    let userId: number | undefined;
    const header = String(req.headers?.authorization ?? '');
    if (header.startsWith('Bearer ')) {
      try {
        const decoded = jwt.verify(
          header.slice(7),
          process.env.JWT_SECRET,
        ) as { id: number };
        userId = decoded.id;
      } catch {
        userId = undefined;
      }
    }
    return this.support.createContact({
      userId,
      name,
      email,
      phone: body?.phone,
      message,
    });
  }

  @Get('tickets')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'My support tickets' })
  list(@Req() req: any) {
    return this.support.listTickets(req.user.id);
  }

  @Post('tickets')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Open a support ticket' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['subject', 'message'],
      properties: {
        subject: { type: 'string', example: 'Cannot change my phone' },
        message: { type: 'string', example: 'The OTP never arrives.' },
      },
    },
  })
  create(@Req() req: any, @Body() body: { subject?: string; message?: string }) {
    const subject = String(body?.subject ?? '').trim();
    const message = String(body?.message ?? '').trim();
    if (!subject || !message) {
      throw new BadRequestException('subject and message are required');
    }
    return this.support.createTicket(req.user.id, subject, message);
  }

  @Get('tickets/:id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Ticket details, status, messages, and attachments' })
  get(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.support.getTicket(req.user.id, id);
  }

  @Get('tickets/:id/messages')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Ticket conversation' })
  messages(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.support.listMessages(req.user.id, id);
  }

  @Post('tickets/:id/messages')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Reply on a ticket' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['message'],
      properties: { message: { type: 'string' } },
    },
  })
  reply(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { message?: string },
    @Req() req: any,
  ) {
    const message = String(body?.message ?? '').trim();
    if (!message) throw new BadRequestException('message is required');
    return this.support.addMessage(req.user.id, id, message);
  }

  @Post('tickets/:id/attachments')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({
    summary: 'Attach a private file to a ticket',
    description: 'Multipart field `file`. PDF or image, max 10 MB. No public URL.',
  })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(upload)
  attach(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: any,
  ) {
    return this.support.addAttachment(req.user.id, id, file);
  }

  @Get('tickets/:id/attachments/:attachmentId/file')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Download a ticket attachment' })
  async attachmentFile(
    @Param('id', ParseIntPipe) id: number,
    @Param('attachmentId', ParseIntPipe) attachmentId: number,
    @Req() req: any,
  ) {
    const file = await this.support.attachmentFile(req.user.id, id, attachmentId);
    return new StreamableFile(file.stream, {
      type: file.mimeType,
      disposition: `inline; filename="${file.originalName.replace(/"/g, '')}"`,
    });
  }
}
