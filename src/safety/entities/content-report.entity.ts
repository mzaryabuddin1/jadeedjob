import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';

export const REPORT_TARGET_TYPES = [
  'job',
  'profile',
  'page',
  'post',
  'reel',
  'comment',
  'chat_message',
] as const;
export type ReportTargetType = (typeof REPORT_TARGET_TYPES)[number];

@Entity('content_reports')
@Unique('UQ_content_report', ['reporterId', 'targetType', 'targetId'])
@Index('IDX_content_report_target', ['targetType', 'targetId'])
export class ContentReport {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  reporterId: number;

  @Column({ type: 'varchar', length: 20 })
  targetType: ReportTargetType;

  @Column()
  targetId: number;

  @Column({ type: 'varchar', length: 32 })
  reason: string;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  details: string | null;

  @Column({ type: 'varchar', length: 16, default: 'open' })
  status: 'open' | 'reviewed';

  @CreateDateColumn()
  createdAt: Date;
}
