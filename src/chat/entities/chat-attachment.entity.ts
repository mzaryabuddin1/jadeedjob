import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

/** Private chat file. Download requires a JWT and chat membership. */
@Entity('chat_attachments')
@Index('IDX_chat_attachment_owner', ['userId'])
export class ChatAttachment {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @Column({ type: 'int', nullable: true })
  conversationId: number | null;

  @Column({ type: 'int', nullable: true })
  messageId: number | null;

  @Column({ type: 'varchar', length: 80 })
  storedName: string;

  @Column({ type: 'varchar', length: 180 })
  originalName: string;

  @Column({ type: 'varchar', length: 80 })
  mimeType: string;

  @Column({ type: 'int' })
  size: number;

  @CreateDateColumn()
  createdAt: Date;
}
