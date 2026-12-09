import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  ManyToMany,
  JoinTable,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { Filter } from 'src/filter/entities/filter.entity';
import { JobApplication } from 'src/job-application/entities/job-application.entity';
import { User } from 'src/users/entities/user.entity';
import { Page } from 'src/pages/entities/page.entity';

@Entity('jobs')
export class Job {
  @PrimaryGeneratedColumn()
  id: number;

  /** All categories of this job (1–10), stored in `job_filters` */
  @ManyToMany(() => Filter, (filter) => filter.taggedJobs, { eager: true })
  @JoinTable({
    name: 'job_filters',
    joinColumn: { name: 'jobId', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'filterId', referencedColumnName: 'id' },
  })
  filters: Filter[];

  @Column()
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  /** Optional job photos (max 4 URLs) */
  @Column({ type: 'simple-json', nullable: true })
  pictures: string[] | null;

  /** When true, location is optional */
  @Column({ default: false })
  isRemote: boolean;

  @Column({ nullable: true })
  requirements: string;

  @Column('simple-array', { nullable: true })
  benefits: string[];

  @Column('simple-array', { nullable: true })
  shifts: string[];

  @Column('simple-array', { nullable: true })
  jobTypes: string[];

  @Column()
  salaryType: string;

  @Column('double')
  salaryAmount: number;

  @Column({ nullable: true })
  currency: string;

  // MySQL Geo Point
  @Column({
    type: 'point',
    spatialFeatureType: 'Point',
    srid: 4326,
    nullable: true,
    transformer: {
      from: (value: any) => {
        if (!value) return null;

        // mysql2 / geographic SRS: with axis-order=long-lat, x=lng y=lat
        if (value.x !== undefined && value.y !== undefined) {
          // Prefer explicit lat/lng if driver already labeled them
          if (value.lat != null && value.lng != null) {
            return { lat: +value.lat, lng: +value.lng };
          }
          return { lng: +value.x, lat: +value.y };
        }

        // raw SQL WKT POINT(lng lat) when stored with axis-order=long-lat
        if (typeof value === 'string') {
          const m = value.match(/POINT\(([-\d.]+)\s+([-\d.]+)\)/);
          if (m) return { lng: +m[1], lat: +m[2] };
        }

        return null;
      },
      to: (value) => value,
    },
  })
  location: { lat: number; lng: number };

  @Column({ type: 'date', nullable: true })
  startDate: Date;

  @Column({ type: 'date', nullable: true })
  endDate: Date;

  @Column({ nullable: true })
  industry: string;

  @Column({ nullable: true })
  educationLevel: string;

  @Column({ nullable: true })
  experienceRequired: string;

  @Column('simple-array', { nullable: true })
  languageRequirements: string[];

  @Column({ default: true })
  isActive: boolean;

  /**
   * open = published and accepting applicants.
   * closed = intake stopped; the posting and existing applications stay.
   * draft = not published. Editing a draft does not set editedAt.
   * Existing rows default to open. Closing does not backfill editedAt.
   */
  @Column({ type: 'varchar', length: 20, default: 'open' })
  status: 'open' | 'closed' | 'draft';

  /** First time public details of a published job actually change. Never copied from updatedAt. */
  @Column({ type: 'datetime', nullable: true, default: null })
  editedAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @Column()
  createdBy: number;

  @ManyToOne(() => User, (user) => user.jobsCreated)
  @JoinColumn({ name: 'createdBy' })
  creator: User;

  @OneToMany(() => JobApplication, (app) => app.job)
  applications: JobApplication[];

  @Column({ nullable: true })
  pageId?: number;

  @ManyToOne(() => Page, { nullable: true })
  @JoinColumn({ name: 'pageId' })
  page?: Page;
}
