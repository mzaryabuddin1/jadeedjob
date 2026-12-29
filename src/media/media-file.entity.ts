import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

export type MediaKind = 'image' | 'video';

/**
 * Every uploaded image / video is recorded with its owner. A post can only
 * attach files its author uploaded and that are not used yet; files nobody
 * attached within 24 hours are deleted.
 */
@Entity('media_files')
@Index('IDX_media_user_unused', ['userId', 'usedAt'])
@Index('IDX_media_provider_upload', ['providerUploadId'])
@Index('IDX_media_provider_asset', ['providerAssetId'])
export class MediaFile {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @Column({ type: 'varchar', length: 5 })
  kind: MediaKind;

  @Column({ type: 'varchar', length: 40 })
  mimeType: string;

  @Column({ type: 'int' })
  size: number;

  /** file name inside ./uploads/media */
  @Column({ type: 'varchar', length: 120 })
  filename: string;

  @Column({ type: 'varchar', length: 500 })
  url: string;

  /** where the bytes live: our disk, or the Mux video streaming service */
  @Column({ type: 'varchar', length: 10, default: 'local' })
  provider: 'local' | 'mux';

  /** Mux videos stay `processing` until encoding finished; everything else is `ready` */
  @Column({ type: 'varchar', length: 12, default: 'ready' })
  status: 'processing' | 'ready' | 'errored';

  @Column({ type: 'varchar', length: 80, nullable: true })
  providerUploadId: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  providerAssetId: string | null;

  /** Mux playback id: https://stream.mux.com/<playbackId>.m3u8 */
  @Column({ type: 'varchar', length: 80, nullable: true })
  playbackId: string | null;

  @Column({ type: 'int', nullable: true })
  durationMs: number | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  errorMessage: string | null;

  /** set when a post attached the file */
  @Column({ type: 'datetime', nullable: true })
  usedAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;
}
