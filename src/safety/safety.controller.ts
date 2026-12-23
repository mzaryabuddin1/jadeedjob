import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import Joi from 'joi';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { JoiValidationPipe } from 'src/common/pipes/joi-validation.pipe';
import { REPORT_REASON_KEYS } from './report-reasons';
import { REPORT_TARGET_TYPES } from './entities/content-report.entity';
import { SafetyService } from './safety.service';

const reportSchema = Joi.object({
  targetType: Joi.string()
    .valid(...REPORT_TARGET_TYPES)
    .required(),
  targetId: Joi.number().integer().positive().required(),
  reason: Joi.string()
    .valid(...REPORT_REASON_KEYS)
    .required(),
  details: Joi.string().trim().max(1000).allow('', null),
});

const errorExample = {
  statusCode: 400,
  error: 'Bad Request',
  message: 'Validation failed',
  errors: [{ field: 'reason', message: 'reason must be one of the listed values' }],
};

@ApiTags('Safety')
@Controller()
export class SafetyController {
  constructor(private readonly safety: SafetyService) {}

  @Get('reports/reasons')
  @ApiOperation({
    summary: 'Predefined report reasons',
    description:
      'Public. Send one `key` as `reason` on `POST /reports`. `details` is optional for every reason.',
  })
  @ApiOkResponse({
    schema: {
      type: 'object',
      properties: {
        data: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              key: { type: 'string', example: 'spam' },
              label: { type: 'string', example: 'Spam' },
              description: { type: 'string' },
            },
          },
        },
      },
    },
  })
  reasons() {
    return this.safety.reasons();
  }

  @Post('reports')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({
    summary: 'Report a job, profile, page, post, reel, comment, or chat message',
    description:
      'JWT required. `reason` must be a key from `GET /reports/reasons`. `details` is optional, max 1000 characters. Reporting the same item again returns the original report with `duplicate: true`. You cannot report yourself, your own page, job, post, reel, comment, or message.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['targetType', 'targetId', 'reason'],
      properties: {
        targetType: { type: 'string', enum: [...REPORT_TARGET_TYPES] },
        targetId: { type: 'number', example: 12 },
        reason: { type: 'string', enum: [...REPORT_REASON_KEYS], example: 'spam' },
        details: {
          type: 'string',
          nullable: true,
          example: 'This job asks applicants to pay a fee.',
        },
      },
    },
  })
  @ApiOkResponse({
    schema: {
      type: 'object',
      properties: {
        id: { type: 'number' },
        targetType: { type: 'string' },
        targetId: { type: 'number' },
        reason: { type: 'string' },
        details: { type: 'string', nullable: true },
        status: { type: 'string', example: 'open' },
        createdAt: { type: 'string', format: 'date-time' },
        duplicate: { type: 'boolean' },
      },
    },
  })
  @ApiResponse({ status: 400, schema: { example: errorExample } })
  @ApiResponse({
    status: 401,
    schema: {
      example: {
        statusCode: 401,
        error: 'Unauthorized',
        message: 'Missing or invalid Authorization header',
      },
    },
  })
  @ApiResponse({
    status: 403,
    schema: {
      example: {
        statusCode: 403,
        error: 'Forbidden',
        message: 'You can only report a message from a chat you are in',
      },
    },
  })
  report(
    @Body(new JoiValidationPipe(reportSchema))
    body: {
      targetType: (typeof REPORT_TARGET_TYPES)[number];
      targetId: number;
      reason: string;
      details?: string | null;
    },
    @Req() req: any,
  ) {
    return this.safety.report(
      req.user.id,
      body.targetType,
      body.targetId,
      body.reason,
      body.details ?? undefined,
    );
  }

  @Get('users/me/blocks')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({
    summary: 'People and pages I blocked',
    description:
      'Account-level blocks. `GET /chat/blocks` remains the chat-only list and does not include pages.',
  })
  @ApiOkResponse({
    schema: {
      type: 'object',
      properties: {
        users: { type: 'array', items: { type: 'object' } },
        pages: { type: 'array', items: { type: 'object' } },
      },
    },
  })
  list(@Req() req: any) {
    return this.safety.listBlocks(req.user.id);
  }

  @Post('users/:id/block')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({
    summary: 'Block a user',
    description:
      'Idempotent. Also stops chat with that person and unfollows them. This is separate from `POST /chat/blocks/:userId`.',
  })
  blockUser(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.safety.block(req.user.id, 'user', id);
  }

  @Delete('users/:id/block')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Unblock a user' })
  unblockUser(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.safety.unblock(req.user.id, 'user', id);
  }

  @Post('pages/:id/block')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({
    summary: 'Block a business page',
    description: 'Idempotent. Unfollows the page. You cannot block a page you own.',
  })
  blockPage(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.safety.block(req.user.id, 'page', id);
  }

  @Delete('pages/:id/block')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Unblock a business page' })
  unblockPage(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.safety.unblock(req.user.id, 'page', id);
  }
}
