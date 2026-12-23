import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
} from 'typeorm';
import { User } from 'src/users/entities/user.entity';
import { PageMember } from './page-member.entity';

@Entity('pages')
export class Page {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  page_name: string;

  @Column({ nullable: true })
  business_name: string;

  /**
   * Unique page handle, stored lowercase. Null only for pages that existed
   * before usernames were required; new pages must send one.
   * Collation is case-insensitive, so the unique key rejects "Acme" and "acme".
   */
  @Column({ type: 'varchar', length: 255, unique: true, nullable: true })
  username: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  page_logo: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  website_url: string;

  @Column({ nullable: true })
  official_email: string;

  @Column({ nullable: true })
  official_phone: string;

  @Column({ nullable: true })
  industry_type: string;

  @Column({ type: 'text', nullable: true })
  page_description: string;

  @Column({ nullable: true })
  founded_year: number;

  @Column({ nullable: true })
  country: string;

  @Column({ nullable: true })
  state: string;

  @Column({ nullable: true })
  city: string;

  /** Optional city list id. `city` stays the display name, including free-text names. */
  @Column({ type: 'int', nullable: true })
  cityId: number | null;

  @Column({ nullable: true })
  postal_code: string;

  @Column({ nullable: true })
  address_line1: string;

  @Column({ nullable: true })
  address_line2: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  google_maps_link: string;

  @Column({ nullable: true })
  business_registration_number: string;

  @Column({ nullable: true })
  tax_identification_number: string;

  @Column({ nullable: true })
  registration_authority: string;

  @Column({ nullable: true })
  business_license_document: string;

  @Column({ nullable: true })
  page_type: string;

  @Column({ nullable: true })
  representative_name: string;

  @Column({ nullable: true })
  representative_designation: string;

  @Column({ nullable: true })
  representative_email: string;

  @Column({ nullable: true })
  representative_phone: string;

  @Column({ nullable: true })
  id_proof_document: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  linkedin_page_url: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  facebook_page_url: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  instagram_page_url: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  twitter_page_url: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  youtube_channel_url: string;

  @Column({ nullable: true })
  verified_email_domain: string;

  @Column({ nullable: true })
  number_of_employees: number;

  @Column({ nullable: true })
  annual_revenue_range: string;

  @Column({ type: 'simple-array', nullable: true })
  client_list: string[];

  @Column({ type: 'simple-array', nullable: true })
  certifications: string[];

  /** Average stars employees gave this page (jobs posted under it) */
  @Column({ type: 'float', nullable: true })
  page_rating: number;

  @Column({ type: 'int', default: 0 })
  page_rating_count: number;

  /** Cached follower count (kept in sync by FollowService) */
  @Column({ type: 'int', default: 0 })
  followersCount: number;

  /** The verified tick - only set by staff after reviewing the documents */
  @Column({ type: 'boolean', default: false })
  is_verified: boolean;

  @Column({ type: 'datetime', nullable: true })
  verified_at: Date | null;

  /** none -> pending (documents sent) -> verified | rejected */
  @Column({ type: 'varchar', length: 10, default: 'none' })
  verification_status: 'none' | 'pending' | 'verified' | 'rejected';

  @Column()
  ownerId: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'ownerId' })
  owner: User;

  @OneToMany(() => PageMember, (member) => member.page, {
    cascade: true,
  })
  members: PageMember[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
