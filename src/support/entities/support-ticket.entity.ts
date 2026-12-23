import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export type TicketStatus = 'open' | 'pending' | 'closed';

@Entity('support_tickets')
@Index('IDX_support_ticket_user', ['userId', 'id'])
export class SupportTicket {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @Column({ type: 'varchar', length: 160 })
  subject: string;

  @Column({ type: 'varchar', length: 16, default: 'open' })
  status: TicketStatus;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
