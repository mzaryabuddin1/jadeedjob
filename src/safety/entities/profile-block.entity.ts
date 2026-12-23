import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';

export type BlockTargetType = 'user' | 'page';

/** Account-level block of a person or a business page. Separate from chat-only blocks. */
@Entity('profile_blocks')
@Unique('UQ_profile_block', ['blockerId', 'targetType', 'targetId'])
@Index('IDX_profile_block_target', ['targetType', 'targetId'])
export class ProfileBlock {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  blockerId: number;

  @Column({ type: 'varchar', length: 8 })
  targetType: BlockTargetType;

  @Column()
  targetId: number;

  @CreateDateColumn()
  createdAt: Date;
}
