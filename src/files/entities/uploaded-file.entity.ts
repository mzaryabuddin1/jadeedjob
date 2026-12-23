import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

/** A public `/uploads` file from `POST /files/upload`. Unused files are cleaned up. */
@Entity('uploaded_files')
export class UploadedFileRecord {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int', nullable: true })
  userId: number | null;

  @Column({ type: 'varchar', length: 80 })
  filename: string;

  @Column({ type: 'varchar', length: 500 })
  url: string;

  @CreateDateColumn()
  createdAt: Date;
}
