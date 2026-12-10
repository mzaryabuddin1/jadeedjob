import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In, Brackets, SelectQueryBuilder } from 'typeorm';
import { Job } from './entities/job.entity';
import { User } from '../users/entities/user.entity';
import { NotificationService } from '../notification/notification.service';
import { Page } from 'src/pages/entities/page.entity';
import { roleHasPermission } from 'src/pages/page-permissions';
import { PAGE_MANAGER_ROLES } from './job-employer.util';
import { Filter, normalizeFilterIcon } from 'src/filter/entities/filter.entity';

@Injectable()
export class JobService {
  constructor(
    @InjectRepository(Job)
    private jobRepo: Repository<Job>,

    @InjectRepository(User)
    private userRepo: Repository<User>,

    @InjectRepository(Page)
    private pageRepo: Repository<Page>,

    @InjectRepository(Filter)
    private filterRepo: Repository<Filter>,

    private notificationService: NotificationService,
  ) {}

  /**
   * Google Maps / GeoJSON order: `{ lat, lng }` → WKT `POINT(lng lat)`.
   * MySQL SRID 4326 defaults to lat-lng axis order, so we force `axis-order=long-lat`.
   */
  private toPointSql(lat: number, lng: number): string {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      throw new BadRequestException('lat and lng must be valid numbers');
    }
    if (lat < -90 || lat > 90) {
      throw new BadRequestException(
        `Invalid latitude ${lat}. Must be between -90 and 90 (Google Maps lat).`,
      );
    }
    if (lng < -180 || lng > 180) {
      throw new BadRequestException(
        `Invalid longitude ${lng}. Must be between -180 and 180 (Google Maps lng).`,
      );
    }
    return `ST_GeomFromText('POINT(${lng} ${lat})', 4326, 'axis-order=long-lat')`;
  }

  private static readonly SORTABLE_COLUMNS = [
    'id',
    'createdAt',
    'updatedAt',
    'title',
    'salaryAmount',
    'startDate',
    'endDate',
  ];

  /** Whitelist sort column — query params must never reach ORDER BY raw */
  private safeSortColumn(sortBy: any): string {
    return JobService.SORTABLE_COLUMNS.includes(sortBy) ? sortBy : 'createdAt';
  }

  private safeSortOrder(sortOrder: any): 'ASC' | 'DESC' {
    return String(sortOrder).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
  }

  /** `filter` query param: single id or comma list (`1,11,17`) */
  private parseFilterQuery(filter: any): number[] {
    if (filter == null || filter === '') return [];
    const parts = Array.isArray(filter) ? filter : String(filter).split(',');
    return [
      ...new Set(
        parts.map((s) => Number(String(s).trim())).filter((n) => n > 0),
      ),
    ];
  }

  /** Slim category for job responses — what the app needs to render a chip */
  private toJobFilter(f: Filter) {
    return { id: f.id, name: f.name, icon: normalizeFilterIcon(f.icon) };
  }

  /**
   * The page a job belongs to, as the public sees it. The full Page entity
   * also carries private business details (registration / tax numbers...),
   * so job responses must never return it as is.
   */
  private slimPage(page?: Page | null) {
    if (!page) return null;
    return {
      id: page.id,
      page_name: page.page_name,
      username: page.username,
      page_logo: page.page_logo,
      is_verified: !!page.is_verified,
    };
  }

  /** Categories of a job (from `job_filters`) as `filters` + `filterIds` */
  private jobCategories(job: { filters?: Filter[] | null }) {
    const filters = job.filters || [];
    return {
      filters: filters.map((f) => this.toJobFilter(f)),
      filterIds: filters.map((f) => f.id),
    };
  }

  /** Load filters for many jobs in one query (for raw SQL results) */
  private async loadFiltersByJobIds(
    jobIds: number[],
  ): Promise<Map<number, Filter[]>> {
    const map = new Map<number, Filter[]>();
    if (!jobIds.length) return map;

    const jobs = await this.jobRepo
      .createQueryBuilder('job')
      .select('job.id')
      .leftJoinAndSelect('job.filters', 'filters')
      .whereInIds(jobIds)
      .getMany();

    for (const job of jobs) map.set(job.id, job.filters || []);
    return map;
  }

  /** Resolve filterIds / legacy filterId → approved Filter entities (1–10) */
  private async resolveJobFilters(data: {
    filterIds?: number[];
    filterId?: number;
  }): Promise<Filter[]> {
    let ids: number[] = [];

    if (Array.isArray(data.filterIds) && data.filterIds.length) {
      ids = [...new Set(data.filterIds.map(Number))].filter(
        (n) => !Number.isNaN(n) && n > 0,
      );
    } else if (data.filterId != null) {
      ids = [Number(data.filterId)];
    }

    if (!ids.length) {
      throw new BadRequestException(
        'Provide filterIds (array) or filterId — at least 1 category required',
      );
    }
    if (ids.length > 10) {
      throw new BadRequestException(
        'A job can have at most 10 filter categories',
      );
    }

    const filters = await this.filterRepo.find({
      where: {
        id: In(ids),
        status: 'active',
        approvalStatus: 'approved',
      },
    });

    if (filters.length !== ids.length) {
      throw new BadRequestException(
        'One or more filterIds are invalid or not approved',
      );
    }

    // Preserve caller order
    const byId = new Map(filters.map((f) => [f.id, f]));
    return ids.map((id) => byId.get(id)!);
  }

  // ────────────────────────────────────────────────
  // CREATE JOB + SEND NOTIFICATION
  // ────────────────────────────────────────────────
  async createJob(
    data: any,
    userId: number,
    opts: { skipNotification?: boolean } = {},
  ) {
    // `companyId` is a deprecated alias of `pageId` (old app builds)
    const requestedPageId =
      data.pageId != null
        ? Number(data.pageId)
        : data.companyId != null
          ? Number(data.companyId)
          : null;

    let pageId: number | null = null;

    if (requestedPageId) {
      const page = await this.pageRepo.findOne({
        where: { id: requestedPageId },
        relations: ['members'],
      });

      if (!page) {
        throw new BadRequestException('Page not found');
      }

      const member =
        page.ownerId === userId
          ? { role: 'owner' }
          : page.members.find((m) => m.userId === userId);

      if (!member || !roleHasPermission(member.role, 'jobs.manage')) {
        throw new BadRequestException(
          'You are not allowed to create jobs for this page',
        );
      }

      pageId = page.id;
    }

    const isRemote = data.isRemote === true;

    if (!isRemote) {
      if (
        typeof data.location?.lat !== 'number' ||
        typeof data.location?.lng !== 'number'
      ) {
        throw new BadRequestException(
          'Location (lat/lng) is required for on-site jobs',
        );
      }
    }

    const hasLocation =
      typeof data.location?.lat === 'number' &&
      typeof data.location?.lng === 'number';

    const filters = await this.resolveJobFilters(data);

    const pictures =
      Array.isArray(data.pictures) && data.pictures.length
        ? data.pictures.slice(0, 4)
        : null;

    // Whitelist columns only — never spread raw body (postingMode/status/etc.)
    const values: Record<string, any> = {
      title: data.title,
      description: data.description ?? null,
      createdBy: userId,
      pageId: pageId ?? null,
      isRemote,
      pictures,
      salaryType: data.salaryType,
      salaryAmount: data.salaryAmount,
      currency: data.currency ?? null,
      requirements: data.requirements ?? null,
      benefits: data.benefits ?? null,
      shifts: data.shifts ?? null,
      jobTypes: data.jobTypes ?? null,
      startDate: data.startDate ?? null,
      endDate: data.endDate ?? null,
      industry: data.industry ?? null,
      educationLevel: data.educationLevel ?? null,
      experienceRequired: data.experienceRequired ?? null,
      languageRequirements: data.languageRequirements ?? null,
      isActive: true,
      location: hasLocation
        ? () => this.toPointSql(data.location.lat, data.location.lng)
        : null,
    };

    let insertedId: number;
    try {
      const insertResult = await this.jobRepo
        .createQueryBuilder()
        .insert()
        .into(Job)
        .values(values)
        .execute();

      insertedId = insertResult.identifiers?.[0]?.id;
    } catch (err: any) {
      const msg = err?.message || String(err);
      if (/Unknown column|ER_BAD_FIELD_ERROR|doesn't exist/i.test(msg)) {
        throw new BadRequestException(
          `Database schema missing columns (isRemote/pictures?). Restart app with synchronize or run ALTER. Detail: ${msg}`,
        );
      }
      throw err;
    }

    if (!insertedId) {
      throw new BadRequestException('Failed to create job');
    }

    // Set M2M via relation API — avoid save() which re-writes POINT as object → MySQL 500
    await this.jobRepo
      .createQueryBuilder()
      .relation(Job, 'filters')
      .of(insertedId)
      .add(filters.map((f) => f.id));

    const withFilters = await this.jobRepo.findOne({
      where: { id: insertedId },
      relations: ['filters', 'page'],
    });

    // Notify users who prefer any of this job's filters (one notification per
    // user, push/email per their settings). Runs in the background — it never
    // delays or fails the create response.
    if (withFilters && !opts.skipNotification) {
      void this.notificationService.notifyJobCreated(withFilters);
    }

    return {
      ...withFilters,
      ...(withFilters ? this.jobCategories(withFilters) : {}),
      page: this.slimPage(withFilters?.page),
    };
  }

  // ────────────────────────────────────────────────
  // GEO: FIND NEARBY JOBS
  // ────────────────────────────────────────────────
  async findNearbyJobs(query: any) {
    const {
      lat,
      lng,
      page = 1,
      limit = 10,
      radiusKm,
      search = '',
      filter,
      sortBy = 'createdAt',
      sortOrder = 'DESC',
    } = query;

    const currentPage = Math.max(1, Number(page) || 1);
    const take = Math.min(100, Math.max(1, Number(limit) || 10));
    const offset = (currentPage - 1) * take;

    // Radius is opt-in: only filter by distance when radiusKm is passed
    const hasRadius =
      radiusKm !== undefined && radiusKm !== null && radiusKm !== '';
    const radiusMeters = hasRadius ? Number(radiusKm) * 1000 : null;
    if (hasRadius && !(radiusMeters > 0)) {
      throw new BadRequestException('radiusKm must be a number greater than 0');
    }

    // Google Maps order + MySQL long-lat axis (validated numbers only)
    const point = this.toPointSql(Number(lat), Number(lng));
    const distanceSql = `ST_Distance_Sphere(ST_SRID(j.location, 4326), ${point})`;

    const where = ['j.isActive = 1'];
    const params: any[] = [];

    if (hasRadius) {
      where.push(`${distanceSql} <= ?`);
      params.push(radiusMeters);
    }

    if (search) {
      where.push('j.description LIKE ?');
      params.push(`%${search}%`);
    }

    const filterIds = this.parseFilterQuery(filter);
    if (filterIds.length) {
      where.push(
        'EXISTS (SELECT 1 FROM job_filters jf WHERE jf.jobId = j.id AND jf.filterId IN (?))',
      );
      params.push(filterIds);
    }

    const orderBy =
      sortBy === 'distance' ? 'distance' : `j.${this.safeSortColumn(sortBy)}`;
    const direction = this.safeSortOrder(sortOrder);

    // ────────────────────────────────────────────────
    // 1️⃣ DATA QUERY
    // ────────────────────────────────────────────────
    const jobs = await this.jobRepo.query(
      `
    SELECT
      j.*,
      ST_Longitude(j.location) AS lng,
      ST_Latitude(j.location) AS lat,
      p.id AS page_id,
      p.page_name,
      p.username AS page_username,
      p.page_logo,
      p.is_verified AS page_is_verified,
      ${distanceSql} AS distance
    FROM jobs j
    LEFT JOIN pages p ON p.id = j.pageId
    WHERE ${where.join(' AND ')}
    ORDER BY ${orderBy} ${direction}
    LIMIT ? OFFSET ?
  `,
      [...params, take, offset],
    );

    // ────────────────────────────────────────────────
    // 2️⃣ COUNT QUERY
    // ────────────────────────────────────────────────
    const countResult = await this.jobRepo.query(
      `
    SELECT COUNT(*) AS total
    FROM jobs j
    WHERE ${where.join(' AND ')}
  `,
      params,
    );

    const total = Number(countResult[0]?.total || 0);

    // Raw SQL can't load the M2M — attach tagged categories separately
    const filtersByJob = await this.loadFiltersByJobIds(jobs.map((j) => j.id));

    // ────────────────────────────────────────────────
    // 3️⃣ RESPONSE NORMALIZATION
    // ────────────────────────────────────────────────
    return {
      data: jobs.map((j) => ({
        ...j,
        ...this.jobCategories({ filters: filtersByJob.get(j.id) }),
        location: {
          lat: j.lat,
          lng: j.lng,
        },
        jobType: j.page_id ? 'page' : 'open',
        page: j.page_id
          ? {
              id: j.page_id,
              page_name: j.page_name,
              username: j.page_username,
              page_logo: j.page_logo,
              is_verified: !!j.page_is_verified,
            }
          : null,
      })),
      total,
      totalPages: Math.ceil(total / take),
      currentPage,
    };
  }

  // ────────────────────────────────────────────────
  // NORMAL SEARCH (NO GEO)
  // ────────────────────────────────────────────────
  async findJobs(query: any, userId?: number) {
    const {
      filter,
      page = 1,
      limit = 10,
      search,
      sortBy = 'createdAt',
      sortOrder = 'DESC',
      lat,
      lng,
      myjobs = false,
      scope,
      pageId,
      status,
    } = query;

    if (scope !== undefined && !['all', 'page', 'myposted'].includes(scope)) {
      throw new BadRequestException('scope must be all, page or myposted');
    }
    /** "my jobs" list: `scope` implies it */
    const mine = myjobs === 'true' || scope !== undefined;

    // an empty value means "not sent"
    const wantedStatus = status && status !== 'all' ? status : undefined;
    if (wantedStatus && !['active', 'closed'].includes(wantedStatus)) {
      throw new BadRequestException('status must be active, closed or all');
    }
    if (wantedStatus && !mine) {
      throw new BadRequestException('status works only on my jobs (send scope)');
    }

    // narrows scope=page to one page; without scope it is ignored as before
    let onlyPageId: number | undefined;
    if (scope !== undefined && pageId) {
      if (scope !== 'page') {
        throw new BadRequestException('pageId works only with scope=page');
      }
      onlyPageId = Number(pageId);
      if (!Number.isInteger(onlyPageId) || onlyPageId < 1) {
        throw new BadRequestException('pageId must be a positive number');
      }
    }

    // 🔹 GEO SEARCH (public jobs only)
    if (lat && lng && !mine) {
      return this.findNearbyJobs(query);
    }

    const qb = this.jobRepo
      .createQueryBuilder('job')
      .leftJoinAndSelect('job.page', 'page')
      .leftJoinAndSelect('job.filters', 'filters');

    if (mine) {
      if (!userId) {
        throw new BadRequestException('User not authenticated');
      }
      if (scope === undefined) {
        // old behaviour: everything I created
        qb.andWhere('job.createdBy = :userId', { userId });
      } else {
        // posted by me as an individual
        const personal = 'job.pageId IS NULL AND job.createdBy = :userId';
        // jobs of the pages whose jobs I manage right now, whoever posted them
        const ofMyPages = `job.pageId IS NOT NULL AND (page.ownerId = :userId OR EXISTS (
            SELECT 1 FROM page_members pm
            WHERE pm.pageId = job.pageId AND pm.userId = :userId AND pm.role IN (:...jobRoles)))`;
        qb.andWhere(
          new Brackets((b) => {
            if (scope !== 'page') b.orWhere(`(${personal})`);
            if (scope !== 'myposted') b.orWhere(`(${ofMyPages})`);
          }),
        ).setParameters({ userId, jobRoles: PAGE_MANAGER_ROLES });
      }
    } else {
      qb.andWhere('job.isActive = true');
    }

    // Match via subquery — filtering on the joined `filters` alias would
    // strip every other category from the returned job
    const filterIds = this.parseFilterQuery(filter);
    if (filterIds.length) {
      qb.andWhere(
        'EXISTS (SELECT 1 FROM job_filters jf WHERE jf.jobId = job.id AND jf.filterId IN (:...filterIds))',
        { filterIds },
      );
    }

    if (search) {
      qb.andWhere('job.description LIKE :search', {
        search: `%${search}%`,
      });
    }

    if (onlyPageId) {
      qb.andWhere('job.pageId = :onlyPageId', { onlyPageId });
    }

    // tab badges: same scope / page / category / search, before the status filter
    const statusCounts = mine ? await this.countByStatus(qb.clone()) : null;
    if (wantedStatus) {
      qb.andWhere('job.isActive = :isActive', {
        isActive: wantedStatus === 'active',
      });
    }

    const currentPage = Math.max(1, Number(page) || 1);
    const take = Math.min(100, Math.max(1, Number(limit) || 10));

    qb.orderBy(
      `job.${this.safeSortColumn(sortBy)}`,
      this.safeSortOrder(sortOrder),
    )
      .take(take)
      .skip((currentPage - 1) * take);

    const [jobs, total] = await qb.getManyAndCount();

    const applicantsByJob =
      mine ? await this.applicantCounts(jobs.map((j) => j.id)) : null;

    return {
      data: jobs.map((job) => ({
        ...job,
        ...this.jobCategories(job),
        ...(applicantsByJob
          ? { applicantsCount: applicantsByJob.get(job.id) ?? 0 }
          : {}),
        pageTaggedJob: job.pageId ? true : false,
        page: job.pageId
          ? {
              id: job.page.id,
              page_name: job.page.page_name,
              username: job.page.username,
              page_logo: job.page.page_logo,
              is_verified: !!job.page.is_verified,
            }
          : null,
      })),
      total,
      totalPages: Math.ceil(total / take),
      currentPage,
      ...(statusCounts ? { statusCounts } : {}),
    };
  }

  /** `closed` = not active, so active + closed always equals total */
  private async countByStatus(qb: SelectQueryBuilder<Job>) {
    const rows = await qb
      .select('job.isActive', 'isActive')
      .addSelect('COUNT(DISTINCT job.id)', 'n')
      .groupBy('job.isActive')
      .getRawMany();
    const count = (active: boolean) =>
      rows
        .filter((r) => !!Number(r.isActive) === active)
        .reduce((sum, r) => sum + Number(r.n), 0);
    const active = count(true);
    const closed = count(false);
    return { total: active + closed, active, closed };
  }

  /** Application totals for the caller's own jobs. Jobs with no applicants are 0. */
  private async applicantCounts(jobIds: number[]) {
    const counts = new Map<number, number>();
    if (!jobIds.length) return counts;

    const rows = await this.jobRepo.manager
      .createQueryBuilder()
      .select('app.jobId', 'jobId')
      .addSelect('COUNT(app.id)', 'applicantsCount')
      .from('job_applications', 'app')
      .where('app.jobId IN (:...jobIds)', { jobIds })
      .groupBy('app.jobId')
      .getRawMany<{ jobId: string; applicantsCount: string }>();

    for (const row of rows) {
      counts.set(Number(row.jobId), Number(row.applicantsCount));
    }
    return counts;
  }

  async findJobById(id: number) {
    const job = await this.jobRepo.findOne({
      where: { id },
      relations: ['filters', 'page'],
    });

    if (!job) {
      throw new NotFoundException(`Job with ID ${id} not found`);
    }

    return {
      ...job,
      ...this.jobCategories(job),
      page: this.slimPage(job.page),
    };
  }

  async updateJob(id: number, data: any, userId: number) {
    const job = await this.jobRepo.findOne({
      where: { id },
      relations: ['filters'],
    });

    if (!job) throw new NotFoundException(`Job with ID ${id} not found`);

    const effectivePageId =
      data.pageId !== undefined ? data.pageId : (job.pageId ?? null);

    if (effectivePageId) {
      const page = await this.pageRepo.findOne({
        where: { id: effectivePageId },
        relations: ['members'],
      });

      if (!page) throw new BadRequestException('Page not found');

      const member =
        page.ownerId === userId
          ? { role: 'owner' }
          : page.members.find((m) => m.userId === userId);

      if (!member || !roleHasPermission(member.role, 'jobs.manage')) {
        throw new BadRequestException(
          'You are not allowed to update jobs for this page',
        );
      }
    } else {
      if (job.createdBy !== userId) {
        throw new BadRequestException('You are not allowed to update this job');
      }
    }

    // Location / remote:
    // - isRemote true → location optional (omit or clear if not provided)
    // - isRemote false (or becoming on-site) → location required when provided/needed
    let locationUpdate: any = undefined;
    const becomingRemote = data.isRemote === true;
    const becomingOnSite = data.isRemote === false;

    if (becomingRemote && data.location == null) {
      locationUpdate = null;
    } else if (data.location) {
      if (
        typeof data.location?.lat !== 'number' ||
        typeof data.location?.lng !== 'number'
      ) {
        throw new BadRequestException('Valid location (lat/lng) is required');
      }
      locationUpdate = () =>
        this.toPointSql(data.location.lat, data.location.lng);
    } else if (becomingOnSite && !job.location) {
      throw new BadRequestException(
        'Location (lat/lng) is required for on-site jobs',
      );
    }

    const {
      createdBy,
      location,
      filterIds,
      filterId,
      filters: _filters,
      pictures,
      ...patch
    } = data;

    const updatePayload: any = {
      ...patch,
    };

    if (data.pageId !== undefined) {
      updatePayload.pageId = data.pageId ?? null;
    }

    if (locationUpdate !== undefined) {
      updatePayload.location = locationUpdate;
    }

    if (pictures !== undefined) {
      updatePayload.pictures =
        Array.isArray(pictures) && pictures.length
          ? pictures.slice(0, 4)
          : null;
    }

    if (data.description !== undefined) {
      updatePayload.description = data.description || null;
    }

    // Update categories if provided
    let nextFilters: Filter[] | undefined;
    if (filterIds !== undefined || filterId !== undefined) {
      nextFilters = await this.resolveJobFilters({ filterIds, filterId });
    }

    // Never pass location object through .update() — use QueryBuilder raw SQL
    const { location: locRaw, ...scalarPatch } = updatePayload;
    delete scalarPatch.editedAt;
    delete scalarPatch.status;
    delete scalarPatch.isActive;
    delete scalarPatch.createdBy;
    delete scalarPatch.vacancies;

    const oldFilterIds = (job.filters || []).map((f) => f.id);
    const newFilterIds = nextFilters?.map((f) => f.id);
    const filtersChanged =
      newFilterIds !== undefined && !this.sameIdSet(oldFilterIds, newFilterIds);
    const locationChanged = this.locationChanged(job.location, data, locationUpdate);
    const scalarsChanged = this.publicScalarsChanged(job, scalarPatch);
    const publicChanged = scalarsChanged || locationChanged || filtersChanged;

    // Draft edits, no-op saves, closing, and hiring decisions do not stamp editedAt.
    if (publicChanged && job.status !== 'draft') {
      scalarPatch.editedAt = new Date();
    }

    const hasScalar = Object.keys(scalarPatch).length > 0;
    if (hasScalar || locRaw !== undefined || filtersChanged) {
      await this.jobRepo.manager.transaction(async (manager) => {
        if (hasScalar) {
          await manager.update(Job, { id }, scalarPatch);
        }
        if (locRaw !== undefined) {
          await manager
            .createQueryBuilder()
            .update(Job)
            .set({ location: locRaw })
            .where('id = :id', { id })
            .execute();
        }
        if (filtersChanged && newFilterIds) {
          await manager
            .createQueryBuilder()
            .relation(Job, 'filters')
            .of(id)
            .addAndRemove(newFilterIds, oldFilterIds);
        }
      });
    }

    const updated = await this.jobRepo.findOne({
      where: { id },
      relations: ['filters', 'page'],
    });
    if (!updated) throw new BadRequestException('Failed to load updated job');

    return {
      ...updated,
      ...this.jobCategories(updated),
      page: this.slimPage(updated.page),
    };
  }

  /**
   * Stop new applications. Does not change editedAt or any application row.
   * The job row is locked so an apply that has not inserted yet cannot commit after this.
   */
  async closeJob(id: number, userId: number) {
    await this.jobRepo.manager.transaction(async (manager) => {
      const job = await manager
        .createQueryBuilder(Job, 'job')
        .setLock('pessimistic_write')
        .where('job.id = :id', { id })
        .getOne();
      if (!job) throw new NotFoundException(`Job with ID ${id} not found`);
      await this.assertCanManage(job, userId);
      if (job.status === 'closed') return;

      await manager.update(Job, { id }, { status: 'closed', isActive: false });
    });

    return this.findJobById(id);
  }

  private async assertCanManage(
    job: { createdBy: number; pageId?: number | null },
    userId: number,
  ) {
    if (job.pageId) {
      const page = await this.pageRepo.findOne({
        where: { id: job.pageId },
        relations: ['members'],
      });
      if (!page) throw new BadRequestException('Page not found');
      const member =
        page.ownerId === userId
          ? { role: 'owner' }
          : page.members.find((m) => m.userId === userId);
      if (!member || !roleHasPermission(member.role, 'jobs.manage')) {
        throw new BadRequestException(
          'You are not allowed to update jobs for this page',
        );
      }
      return;
    }
    if (job.createdBy !== userId) {
      throw new BadRequestException('You are not allowed to update this job');
    }
  }

  /** Public posting fields. Closure and hiring are not in this list. */
  private publicScalarsChanged(job: Job, patch: Record<string, any>) {
    const fields = [
      'title',
      'description',
      'requirements',
      'salaryType',
      'salaryAmount',
      'currency',
      'isRemote',
      'industry',
      'educationLevel',
      'experienceRequired',
      'pageId',
      'benefits',
      'shifts',
      'jobTypes',
      'languageRequirements',
      'pictures',
      'startDate',
      'endDate',
    ];
    return fields.some(
      (field) =>
        patch[field] !== undefined &&
        !this.samePublicValue(field, (job as any)[field], patch[field]),
    );
  }

  private samePublicValue(field: string, current: any, next: any) {
    if (
      field === 'benefits' ||
      field === 'shifts' ||
      field === 'jobTypes' ||
      field === 'languageRequirements' ||
      field === 'pictures'
    ) {
      return this.sameList(current, next);
    }
    if (field === 'startDate' || field === 'endDate') {
      return this.sameDay(current, next);
    }
    if (field === 'salaryAmount') return Number(current) === Number(next);
    if (field === 'isRemote') return !!current === !!next;
    if (field === 'pageId') {
      const a = current == null ? null : Number(current);
      const b = next == null ? null : Number(next);
      return a === b;
    }
    return this.blank(current) === this.blank(next);
  }

  private blank(value: any) {
    if (value == null) return null;
    const text = String(value).trim();
    return text === '' ? null : text;
  }

  private sameList(current: any, next: any) {
    const norm = (value: any) => {
      if (value == null) return [];
      const list = Array.isArray(value) ? value : String(value).split(',');
      return list.map((item) => String(item).trim()).filter(Boolean);
    };
    return JSON.stringify(norm(current)) === JSON.stringify(norm(next));
  }

  private sameDay(current: any, next: any) {
    const day = (value: any) => {
      if (value == null || value === '') return null;
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return String(value);
      return date.toISOString().slice(0, 10);
    };
    return day(current) === day(next);
  }

  private sameIdSet(current: number[], next: number[]) {
    if (current.length !== next.length) return false;
    const a = [...current].sort((x, y) => x - y);
    const b = [...next].sort((x, y) => x - y);
    return a.every((id, i) => id === b[i]);
  }

  private locationChanged(current: Job['location'], data: any, locationUpdate: any) {
    if (locationUpdate === undefined) return false;
    if (locationUpdate === null) return current != null;
    const lat = Number(data.location?.lat);
    const lng = Number(data.location?.lng);
    if (!current) return true;
    return (
      Math.abs(Number(current.lat) - lat) > 0.000001 ||
      Math.abs(Number(current.lng) - lng) > 0.000001
    );
  }
}
