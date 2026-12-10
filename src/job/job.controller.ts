import {
  Controller,
  Post,
  Body,
  Req,
  UseGuards,
  Get,
  Query,
  Param,
  Patch,
  ParseIntPipe,
  UseInterceptors,
  UploadedFiles,
  BadRequestException,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { JobService } from './job.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { FilesService } from 'src/files/files.service';
import {
  createJobSchema,
  parseJobBody,
  updateJobSchema,
} from './job.validation';
import { diskStorage } from 'multer';
import { extname } from 'path';

const imageFileFilter = (
  _req: any,
  file: Express.Multer.File,
  cb: (error: Error | null, acceptFile: boolean) => void,
) => {
  if (!file.mimetype?.match(/^image\/(jpeg|jpg|png|webp|gif)$/)) {
    return cb(
      new Error('Only image files are allowed (jpeg, png, webp, gif)'),
      false,
    );
  }
  cb(null, true);
};

const picturesMulter = {
  storage: diskStorage({
    destination: './uploads',
    filename: (_req, file, callback) => {
      const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${extname(file.originalname)}`;
      callback(null, uniqueName);
    },
  }),
  fileFilter: imageFileFilter,
  limits: { files: 4, fileSize: 5 * 1024 * 1024 },
};

function validateBody(schema: typeof createJobSchema, body: any) {
  const { error, value } = schema.validate(body, {
    abortEarly: false,
    stripUnknown: true,
  });
  if (error) {
    throw new BadRequestException({
      message: 'Validation failed',
      errors: error.details.map((err) => err.message),
    });
  }
  return value;
}

function mergePictures(
  urlsFromBody: string[] | undefined,
  files: Express.Multer.File[] | undefined,
  filesService: FilesService,
): string[] | undefined {
  const urls = [...(urlsFromBody || [])];
  if (files?.length) {
    for (const f of files) {
      urls.push(filesService.getFileUrl(f.filename));
    }
  }
  if (urls.length > 4) {
    throw new BadRequestException('Maximum 4 pictures allowed');
  }
  return urls.length ? urls : undefined;
}

const jobBodyProperties = {
  title: { type: 'string', example: 'Warehouse Helper' },
  filterIds: {
    type: 'array',
    items: { type: 'number' },
    example: [1, 11, 17],
    description: 'One or more filter category ids (preferred, max 10)',
  },
  filterId: {
    type: 'number',
    example: 1,
    description:
      'Legacy input alias for `filterIds: [id]` — use filterIds instead',
  },
  description: {
    type: 'string',
    example: 'Need helpers for loading',
    nullable: true,
    description: 'Optional',
  },
  isRemote: {
    type: 'boolean',
    example: false,
    description:
      'If true, location is optional; otherwise location is required',
  },
  pageId: { type: 'number', nullable: true },
  requirements: { type: 'string' },
  benefits: { type: 'array', items: { type: 'string' }, example: ['Meals'] },
  shifts: {
    type: 'array',
    items: {
      type: 'string',
      enum: ['morning', 'evening', 'night', 'rotational'],
    },
  },
  jobTypes: {
    type: 'array',
    items: {
      type: 'string',
      enum: [
        'full-time',
        'part-time',
        'contract',
        'temporary',
        'freelance',
        'internship',
      ],
    },
  },
  salaryType: {
    type: 'string',
    enum: [
      'piece-rate',
      'daily-wage',
      'hourly',
      'monthly',
      'fixed',
      'commission',
      'negotiable',
    ],
    example: 'daily-wage',
  },
  salaryAmount: { type: 'number', example: 1500 },
  currency: { type: 'string', example: 'PKR' },
  location: {
    type: 'object',
    nullable: true,
    properties: {
      lat: { type: 'number', example: 24.8607 },
      lng: { type: 'number', example: 67.0011 },
    },
    description: 'Required when isRemote is false; optional when remote',
  },
  pictures: {
    type: 'array',
    items: { type: 'string', format: 'binary' },
    maxItems: 4,
    description:
      'Optional image files (max 4). Or send picture URLs as JSON array.',
  },
  startDate: { type: 'string', format: 'date' },
  endDate: { type: 'string', format: 'date' },
  industry: { type: 'string' },
  educationLevel: { type: 'string' },
  experienceRequired: { type: 'string' },
  languageRequirements: {
    type: 'array',
    items: { type: 'string' },
  },
};

const jobResponseSchema = {
  type: 'object',
  properties: {
    id: { type: 'number', example: 1 },
    title: { type: 'string', example: 'Warehouse Helper' },
    description: { type: 'string', nullable: true, example: 'Need helpers for loading' },
    salaryType: { type: 'string', example: 'daily-wage' },
    salaryAmount: { type: 'number', example: 1500 },
    currency: { type: 'string', example: 'PKR' },
    isRemote: { type: 'boolean', example: false },
    isActive: {
      type: 'boolean',
      example: true,
      description: 'false after intake is closed, so the job leaves the public list',
    },
    status: {
      type: 'string',
      enum: ['open', 'closed', 'draft'],
      example: 'open',
      description:
        'open = published and accepting applicants. closed = intake stopped; the posting stays readable. draft = not published.',
    },
    editedAt: {
      type: 'string',
      format: 'date-time',
      nullable: true,
      example: null,
      description:
        'Null until a published job’s public details actually change. Never copied from updatedAt. An unchanged save, a draft edit, closing, or accepting someone leaves it null.',
    },
    filterIds: { type: 'array', items: { type: 'number' }, example: [1, 11] },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
  },
};

@ApiTags('Jobs')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard)
@Controller('job')
export class JobController {
  constructor(
    private readonly jobService: JobService,
    private readonly filesService: FilesService,
  ) {}

  @Post()
  @ApiOperation({
    summary: 'Create job',
    description: [
      '- **Categories:** `filterIds` (1–10). All are saved in the `job_filters` table (legacy `filterId` input = one-item `filterIds`)',
      '- Response returns `filterIds` and `filters` (`{ id, name, icon }` each)',
      '- **Pictures:** optional, max **4** images (`multipart` field `pictures`) or URL array',
      '- **Remote:** `isRemote: true` → `location` optional; otherwise `location` required',
      '- **Description:** optional',
      '- Other fields remain optional',
    ].join('\n'),
  })
  @ApiConsumes('multipart/form-data', 'application/json')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['title', 'salaryType', 'salaryAmount'],
      properties: jobBodyProperties,
    },
  })
  @UseInterceptors(FilesInterceptor('pictures', 4, picturesMulter))
  async createJob(
    @UploadedFiles() files: Express.Multer.File[] | undefined,
    @Body() body: any,
    @Req() req: any,
  ) {
    // JSON body from app — multer leaves files empty; multipart uploads attach files
    const raw = body && Object.keys(body).length ? body : {};
    const parsed = parseJobBody(raw);
    const data = validateBody(createJobSchema, parsed);
    const pictures = mergePictures(
      Array.isArray(data.pictures) && data.pictures.length
        ? data.pictures
        : undefined,
      files,
      this.filesService,
    );

    return this.jobService.createJob(
      {
        ...data,
        pageId: data.pageId ?? data.companyId ?? undefined,
        pictures: pictures ?? null,
        description: data.description || null,
        createdBy: req.user.id,
      },
      req.user.id,
    );
  }

  @Get()
  @ApiOperation({
    summary: 'List jobs',
    description: [
      'Every job includes `filterIds`, `filters` (`{ id, name, icon }`), `status`, and `editedAt` (null until a published job is actually edited).',
      '- **My jobs:** `myjobs=true` → only jobs created by the logged-in user (active + inactive, including closed). Each job includes `applicantsCount`.',
      '- **My jobs by who posted:** `scope=myposted` (posted by me as an individual), `scope=page` (jobs of the pages whose jobs I manage today - owner / admin / hiring manager - whoever posted them), `scope=all` (both). `scope` already means "my jobs", `myjobs=true` is not needed with it. Without `scope`, `myjobs=true` behaves as before (everything I created).',
      '- **One page:** with `scope=page`, add `pageId=5` to see only that page (a page whose jobs you do not manage gives an empty list).',
      '- **My jobs status:** `status=active` or `status=closed` (omit or `all` for both). My-jobs responses also carry `statusCounts: { total, active, closed }`, counted with the same scope, `pageId`, `filter` and `search` but before `status`, so tab badges stay stable.',
      '- **Nearby:** send `lat` + `lng` → adds `distance` (meters; null for remote jobs). Add `radiusKm` to limit results to that radius — without it, no radius filter is applied',
      '- **Category:** `filter=11` or `filter=1,11,17` → jobs tagged with any of these',
    ].join('\n'),
  })
  @ApiQuery({ name: 'myjobs', required: false, type: Boolean, example: true })
  @ApiQuery({
    name: 'scope',
    required: false,
    enum: ['all', 'page', 'myposted'],
    description: 'My jobs only, split by who posted them',
  })
  @ApiQuery({
    name: 'pageId',
    required: false,
    type: Number,
    description: 'Only with `scope=page`: jobs of this one page',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['all', 'active', 'closed'],
    description: 'My jobs only',
  })
  @ApiQuery({
    name: 'filter',
    required: false,
    type: String,
    example: '1,11',
    description: 'Single category id or comma-separated ids',
  })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    description: 'Matches job description',
  })
  @ApiQuery({ name: 'lat', required: false, type: Number, example: 24.8607 })
  @ApiQuery({ name: 'lng', required: false, type: Number, example: 67.0011 })
  @ApiQuery({
    name: 'radiusKm',
    required: false,
    type: Number,
    example: 1,
    description:
      'Optional, only with lat/lng. If sent, only jobs within this radius are returned. If omitted, no radius filter is applied.',
  })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    example: 10,
    description: 'Max 100',
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: [
      'createdAt',
      'updatedAt',
      'title',
      'salaryAmount',
      'startDate',
      'endDate',
      'id',
      'distance',
    ],
    description: '`distance` only with lat/lng',
  })
  @ApiQuery({ name: 'sortOrder', required: false, enum: ['DESC', 'ASC'] })
  async findJobs(@Query() query: any, @Req() req: any) {
    return this.jobService.findJobs(query, req.user.id);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get job by id',
    description:
      'Readable for open and closed jobs. `editedAt` is null until a published job’s public details actually change. `status` is `open`, `closed`, or `draft`.',
  })
  @ApiOkResponse({ schema: jobResponseSchema })
  async findJob(@Param('id') id: number) {
    return this.jobService.findJobById(id);
  }

  @Patch(':id/status')
  @ApiOperation({
    summary: 'Close job intake',
    description: [
      'Body is `{ "status": "closed" }`.',
      'Stops new applications. The job stays readable, existing application statuses stay as they are, and `editedAt` is not changed.',
      'The employer can still message, reject, or accept someone who already applied.',
    ].join('\n'),
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['status'],
      properties: {
        status: { type: 'string', enum: ['closed'], example: 'closed' },
      },
    },
  })
  @ApiOkResponse({
    description: 'Same job, now status closed and isActive false. editedAt is unchanged.',
    schema: jobResponseSchema,
  })
  async closeJob(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { status?: string },
    @Req() req: any,
  ) {
    if (body?.status !== 'closed') {
      throw new BadRequestException('status must be "closed"');
    }
    return this.jobService.closeJob(id, req.user.id);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Update job',
    description: [
      'Partial update. Send only changed fields. There is no editedAt request field.',
      'If a public detail of a published job actually changes, the server sets `editedAt`. The same values again, a draft edit, closing the job, or accepting someone does not.',
      '- `filterIds` / `filterId` to replace categories',
      '- `isRemote: true` clears requirement for location (sets remote)',
      '- `pictures` files or URLs replace existing (max 4)',
    ].join('\n'),
  })
  @ApiConsumes('multipart/form-data', 'application/json')
  @ApiBody({
    description:
      'Send only the fields that changed, for example `{ "salaryAmount": 700 }`. Do not send editedAt or status.',
    schema: {
      type: 'object',
      properties: jobBodyProperties,
      example: { salaryAmount: 700 },
    },
  })
  @ApiOkResponse({
    description: 'Updated job. editedAt is set only when a public detail of a published job changed.',
    schema: jobResponseSchema,
  })
  @UseInterceptors(FilesInterceptor('pictures', 4, picturesMulter))
  async patchJob(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFiles() files: Express.Multer.File[],
    @Body() body: any,
    @Req() req: any,
  ) {
    const parsed = parseJobBody(body);
    const data = validateBody(updateJobSchema, parsed);

    const hasPictureInput =
      data.pictures !== undefined || (files && files.length > 0);
    if (hasPictureInput) {
      data.pictures =
        mergePictures(data.pictures, files, this.filesService) ?? [];
    }

    // If switching to remote without location, clear it in service via isRemote
    if (data.isRemote === true && data.location === undefined) {
      // keep location undefined; service nulls when isRemote
    }

    if (data.isRemote === false && data.location !== undefined) {
      // on-site with new location — service validates
    }

    return this.jobService.updateJob(id, data, req.user.id);
  }
}
