import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('support_attachments')
export class SupportAttachment {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  ticketId: number;

  @Column()
  userId: number;

  @Column({ type: 'varchar', length: 180 })
  originalName: string;

  @Column({ type: 'varchar', length: 80 })
  storedName: string;

  @Column({ type: 'varchar', length: 80 })
  mimeType: string;

  @Column({ type: 'int' })
  size: number;

  @CreateDateColumn()
  createdAt: Date;
}
