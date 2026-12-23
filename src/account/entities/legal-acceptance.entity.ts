import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('legal_acceptances')
@Index('UQ_legal_acceptance', ['userId', 'policyKey', 'version'], { unique: true })
export class LegalAcceptance {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @Column({ type: 'varchar', length: 40 })
  policyKey: string;

  @Column({ type: 'varchar', length: 20 })
  version: string;

  @CreateDateColumn()
  acceptedAt: Date;
}
