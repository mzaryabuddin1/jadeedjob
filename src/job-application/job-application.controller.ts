import {
  Controller,
  Post,
  Body,
  Req,
  UseGuards,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  UsePipes,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiTags, ApiQuery } from '@nestjs/swagger';
import { JobApplicationService } from './job-application.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { JoiValidationPipe } from 'src/common/pipes/joi-validation.pipe';
import Joi from 'joi';

@ApiTags('Job Applications')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard)
@Controller('job-application')
export class JobApplicationController {
  constructor(private readonly jobAppService: JobApplicationService) {}

  @Post()
  @ApiOperation({
    summary: 'Apply to a job',
    description: [
      'A user can apply **once** per job (400 `You already applied to this job`), and not to their own job.',
      'A closed job (or a draft / inactive one) returns 400 `This job is closed and is not accepting applications`. The check and the insert run together, so a late apply cannot land after close.',
      'The job owner is **not** pinged instantly: applications are queued and merged into ONE notification after ~30 seconds, even if the job is closed before that batch is sent,',
      'e.g. `3 people applied to your job "X" (12 total)`. Busy jobs are spaced out (at least 2 min between notifications).',
      "Push/email follow the owner's `notification-settings`. Push `data`: `type=job_application, jobId, jobTitle, title, text, count, totalApplications, applicantIds, applicantNames, applicationId, createdAt, path`.",
    ].join('\n'),
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['job'],
      properties: { job: { type: 'number', example: 1 } },
    },
  })
  @UsePipes(
    new JoiValidationPipe(
      Joi.object({
        job: Joi.number().required(),
      }),
    ),
  )
  async apply(@Body() body: any, @Req() req: any) {
    return this.jobAppService.apply({
      jobId: Number(body.job),
      applicantId: req.user.id,
    });
  }

  @Get('my')
  @ApiOperation({ summary: 'My applications' })
  async getMyApplications(
    @Req() req: any,
    @Query('page') page = 1,
    @Query('limit') limit = 10,
  ) {
    return this.jobAppService.getApplicationsByUser(req.user.id, +page, +limit);
  }

  @Get('job/:jobId')
  @ApiOperation({
    summary: 'Applications for a job (employer only)',
    description:
      'Only the employer side may call this: the user who posted the job, or - for a job posted under a page - the page owner / admin / editor (403 otherwise). Applicant objects never include private fields (password hash, FCM tokens, bank details...). Paginated: `{ data, total, totalPages, currentPage }`. Filter with `status` (`total` then counts only that status); sort with `sortBy` + `sortOrder` (default: newest first).\n\n`counts: { all, pending, accepted, rejected }` covers the whole job and does not change with `status`, `sortBy` or `page`: use it for tab badges.\n\n**Pending first:** send `sortBy=status&sortOrder=ASC` on EVERY page (pending, then accepted, then rejected; newest applicant first inside each group; ties broken by id, so the order is stable). New applications or an accept / reject move rows between pages: after a decision or a pull-to-refresh load again from `page=1`, and de-duplicate by application `id` when appending pages.',
  })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    example: 10,
    description: 'Default 10, max 100',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['all', 'pending', 'accepted', 'rejected'],
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: ['createdAt', 'decidedAt', 'status', 'name', 'rating'],
    description:
      'createdAt = applied date (default), decidedAt = accept / reject date, name = applicant name, rating = applicant rating',
  })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: ['DESC', 'ASC'],
    description: 'Default DESC (use ASC for A-Z names)',
  })
  async getByJob(
    @Param('jobId', ParseIntPipe) jobId: number,
    @Req() req: any,
    @Query('page') page = 1,
    @Query('limit') limit = 10,
    @Query('status') status?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: string,
  ) {
    return this.jobAppService.getApplicationsByJob(
      jobId,
      req.user.id,
      +page,
      +limit,
      { status, sortBy, sortOrder },
    );
  }

  @Patch(':id/status')
  @ApiOperation({
    summary: 'Accept or reject an application (employer only)',
    description: [
      'Only the employer side (job poster, or page owner/admin/editor) can decide; 403 otherwise.',
      'Only a **pending** application can be decided and the decision is **final**.',
      'Accepting someone does not close the listing, does not change `editedAt`, and still works after `PATCH /job/:id/status` has closed intake. There is no vacancy cap.',
      '**accepted** → the applicant gets a push/email notification (per their notification settings) and **both sides can now rate each other** (`POST /ratings`). **rejected** → no notification.',
      'Push `data` for accepted: `type=application_accepted, applicationId, jobId, jobTitle, title, text, pageName, pageId, createdAt, path` (`path` from env `NOTIFICATION_APPLICATION_ACCEPTED_PATH`, `{id}` = application id, default `/application/{id}`).',
    ].join('\n'),
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['status'],
      properties: {
        status: {
          type: 'string',
          enum: ['accepted', 'rejected'],
          example: 'accepted',
        },
      },
    },
  })
  async updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body(
      new JoiValidationPipe(
        Joi.object({
          status: Joi.string().valid('accepted', 'rejected').required(),
        }),
      ),
    )
    body: { status: 'accepted' | 'rejected' },
    @Req() req: any,
  ) {
    return this.jobAppService.updateStatus(id, body.status, req.user.id);
  }
}
