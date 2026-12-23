import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('support_messages')
@Index('IDX_support_message_ticket', ['ticketId', 'id'])
export class SupportMessage {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  ticketId: number;

  @Column()
  userId: number;

  @Column({ type: 'varchar', length: 12 })
  author: 'user' | 'support';

  @Column({ type: 'text' })
  body: string;

  @CreateDateColumn()
  createdAt: Date;
}
