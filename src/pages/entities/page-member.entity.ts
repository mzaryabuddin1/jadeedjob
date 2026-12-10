import { User } from 'src/users/entities/user.entity';
import {
  Column,
  CreateDateColumn,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Page } from './page.entity';
import type { ContentGrant, PageRole } from '../page-permissions';

// src/pages/entities/page-member.entity.ts
@Entity('page_members')
export class PageMember {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  pageId: number;

  @ManyToOne(() => Page, (page) => page.members, {
    onDelete: 'CASCADE',
  })
  page: Page;

  @Column()
  userId: number;

  @ManyToOne(() => User)
  user: User;

  @Column({ type: 'varchar', length: 20 })
  role: PageRole;

  /**
   * Content grants copied from the invitation at acceptance.
   * Empty for owner and Page admin, who already have every grant.
   */
  @Column({ type: 'simple-json', nullable: true })
  grants: ContentGrant[] | null;

  @CreateDateColumn()
  createdAt: Date;
}
