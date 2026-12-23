import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('push_devices')
@Index('UQ_push_device_install', ['userId', 'installationId'], { unique: true })
export class PushDevice {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  /** Stable id the app creates once per install. */
  @Column({ type: 'varchar', length: 80 })
  installationId: string;

  @Column({ type: 'varchar', length: 512 })
  fcmToken: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  platform: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
