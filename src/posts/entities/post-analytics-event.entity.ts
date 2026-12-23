import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';

/** One accepted analytics event id per viewer. A retry with the same id is ignored. */
@Entity('post_analytics_events')
@Unique('UQ_post_analytics_event', ['userId', 'eventId'])
export class PostAnalyticsEvent {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @Column({ type: 'varchar', length: 64 })
  eventId: string;

  @Column()
  postId: number;

  @Column({ type: 'varchar', length: 12 })
  type: 'impression' | 'view';

  @CreateDateColumn()
  createdAt: Date;
}
