import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JobApplication } from './entities/job-application.entity';
import { Job } from 'src/job/entities/job.entity';
import { User } from 'src/users/entities/user.entity';
import { ApplicationNotifier } from './application-notifier';
import { Page } from 'src/pages/entities/page.entity';
import { isJobEmployer } from 'src/job/job-employer.util';

/** Never send these applicant fields to an employer */
const PRIVATE_USER_FIELDS = [
  'passwordHash',
  'passwordSalt',
  'fcmTokens',
  'notification_settings',
  'googleId',
  'facebookId',
  'bank_name',
  'account_number',
  'iban',
  'branch_name',
  'swift_code',
  'notes',
  'kyc_status',
  'verified_by_admin_id',
  'verification_date',
  'rejection_reason',
  'isBanned',
];

const APPLICATION_STATUSES = ['pending', 'accepted', 'rejected'];
const APPLICATION_SORT_KEYS = [
  'createdAt',
  'decidedAt',
  'status',
  'name',
  'rating',
];

@Injectable()
export class JobApplicationService {
  constructor(
    @InjectRepository(JobApplication)
    private jobAppRepo: Repository<JobApplication>,

    @InjectRepository(Job)
    private jobRepo: Repository<Job>,

    @InjectRepository(User)
    private userRepo: Repository<User>,

    @InjectRepository(Page)
    private pageRepo: Repository<Page>,

    private applicationNotifier: ApplicationNotifier,
  ) {}

  async apply(data: { jobId: number; applicantId: number }) {
    const job = await this.jobRepo.findOne({
      where: { id: data.jobId },
    });

    if (!job) {
      throw new BadRequestException('Job does not exist or is not active');
    }

    if (await isJobEmployer(this.pageRepo, job, data.applicantId)) {
      throw new BadRequestException(
        "You cannot apply to your own (or your page's) job",
      );
    }

    // Lock the job row together with the insert. A close that commits first
    // is visible here, so a late application cannot slip in after intake stops.
    // An existing application is never reactivated.
    const app = await this.jobAppRepo.manager.transaction(async (manager) => {
      const locked = await manager
        .createQueryBuilder(Job, 'j')
        .where('j.id = :id', { id: data.jobId })
        .setLock('pessimistic_write')
        .getOne();

      if (
        !locked ||
        locked.status === 'closed' ||
        locked.status === 'draft' ||
        !locked.isActive
      ) {
        throw new BadRequestException(
          'This job is closed and is not accepting applications',
        );
      }

      const existing = await manager.findOne(JobApplication, {
        where: { jobId: data.jobId, applicantId: data.applicantId },
      });
      if (existing) {
        throw new BadRequestException('You already applied to this job');
      }

      return manager.save(
        manager.create(JobApplication, {
          jobId: data.jobId,
          applicantId: data.applicantId,
        }),
      );
    });

    // Employer is told later, in a batch (see ApplicationNotifier) - never blocks apply
    await this.applicationNotifier.onApplied(job, app);

    return app;
  }

  async getApplicationsByUser(userId: number, page = 1, limit = 10) {
    const skip = (page - 1) * limit;

    const [applications, total] = await this.jobAppRepo.findAndCount({
      where: { applicantId: userId },
      relations: ['job'],
      skip,
      take: limit,
      order: { createdAt: 'DESC' },
    });

    return {
      data: applications,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
    };
  }

  /** Only the employer side (poster, or page owner/admin/editor) may list applicants */
  async getApplicationsByJob(
    jobId: number,
    userId: number,
    page = 1,
    limit = 10,
    opts: { status?: string; sortBy?: string; sortOrder?: string } = {},
  ) {
    const status = opts.status && opts.status !== 'all' ? opts.status : undefined;
    if (status && !APPLICATION_STATUSES.includes(status)) {
      throw new BadRequestException(
        `status must be ${APPLICATION_STATUSES.join(', ')} or all`,
      );
    }
    const sortBy = opts.sortBy || 'createdAt';
    if (!APPLICATION_SORT_KEYS.includes(sortBy)) {
      throw new BadRequestException(
        `sortBy must be one of: ${APPLICATION_SORT_KEYS.join(', ')}`,
      );
    }
    const dir = String(opts.sortOrder || 'DESC').toUpperCase();
    if (dir !== 'ASC' && dir !== 'DESC') {
      throw new BadRequestException('sortOrder must be ASC or DESC');
    }

    const job = await this.jobRepo.findOne({
      where: { id: jobId },
      select: ['id', 'createdBy', 'pageId'],
    });
    if (!job) throw new NotFoundException('Job not found');

    if (!(await isJobEmployer(this.pageRepo, job, userId))) {
      throw new ForbiddenException(
        'Only the employer can see the applications of this job',
      );
    }

    const currentPage = Math.max(1, Math.floor(page) || 1);
    const take = Math.min(100, Math.max(1, Math.floor(limit) || 10));

    const bySortKey: Record<string, any> = {
      createdAt: { createdAt: dir },
      decidedAt: { decidedAt: dir },
      // grouped by status (ASC = pending first), newest applicant first inside a group
      status: { status: dir, createdAt: 'DESC', id: 'DESC' },
      name: { applicant: { firstName: dir, lastName: dir } },
      rating: { applicant: { ratingAverage: dir, ratingCount: dir } },
    };

    const [apps, total] = await this.jobAppRepo.findAndCount({
      where: { jobId, ...(status ? { status } : {}) },
      relations: ['applicant'],
      // id breaks ties, so a row never repeats or goes missing between pages
      // (key order is sort order, so `id` goes last unless the entry places it)
      order: bySortKey[sortBy].id
        ? bySortKey[sortBy]
        : { ...bySortKey[sortBy], id: dir },
      skip: (currentPage - 1) * take,
      take,
    });

    // applicant is a full user row - strip anything private
    for (const a of apps) {
      for (const field of PRIVATE_USER_FIELDS) {
        delete (a.applicant as any)?.[field];
      }
    }
    return {
      data: apps,
      total,
      totalPages: Math.ceil(total / take),
      currentPage,
      counts: await this.countByStatus(jobId),
    };
  }

  /** tab badges of one job: always all statuses, whatever `status` is selected */
  private async countByStatus(jobId: number) {
    const rows = await this.jobAppRepo
      .createQueryBuilder('app')
      .select('app.status', 'status')
      .addSelect('COUNT(*)', 'n')
      .where('app.jobId = :jobId', { jobId })
      .groupBy('app.status')
      .getRawMany();
    const count = (status: string) =>
      Number(rows.find((r) => r.status === status)?.n ?? 0);
    const pending = count('pending');
    const accepted = count('accepted');
    const rejected = count('rejected');
    return {
      all: pending + accepted + rejected,
      pending,
      accepted,
      rejected,
    };
  }

  /**
   * Employer accepts or rejects a pending application. Final: a decided
   * application cannot be changed. Accepting notifies the applicant and
   * opens up ratings for both sides.
   * Vacancies are not a cap: accepting does not close the job, does not
   * change editedAt, and still works after intake is closed.
   */
  async updateStatus(
    id: number,
    status: 'accepted' | 'rejected',
    userId: number,
  ) {
    const app = await this.jobAppRepo.findOne({
      where: { id },
      relations: ['job'],
    });
    if (!app) throw new NotFoundException('Application not found');

    if (!(await isJobEmployer(this.pageRepo, app.job, userId))) {
      throw new ForbiddenException(
        'Only the employer can accept or reject applications',
      );
    }

    if (app.status !== 'pending') {
      throw new BadRequestException(
        `This application is already ${app.status}`,
      );
    }

    // atomic: two employers (e.g. page admins) clicking at once -> only one wins
    const res = await this.jobAppRepo.update(
      { id, status: 'pending' },
      { status, decidedAt: new Date(), decidedBy: userId },
    );
    if (!res.affected) {
      throw new BadRequestException('This application was already decided');
    }

    const updated = await this.jobAppRepo.findOneOrFail({ where: { id } });

    if (status === 'accepted') {
      // best effort, never blocks or fails the decision
      void this.applicationNotifier.notifyAccepted(updated, app.job);
    }

    return updated;
  }
}
