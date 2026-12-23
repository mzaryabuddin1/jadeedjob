import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export const CREDENTIAL_RECORD_TYPES = [
  'education',
  'experience',
  'certification',
] as const;
export type CredentialRecordType = (typeof CREDENTIAL_RECORD_TYPES)[number];

/** A private file attached to one education, experience, or certification row. */
@Entity('credential_documents')
@Index('IDX_credential_document_record', ['userId', 'recordType', 'recordId'])
export class CredentialDocument {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @Column({ type: 'varchar', length: 20 })
  recordType: CredentialRecordType;

  @Column()
  recordId: number;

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

  @UpdateDateColumn()
  updatedAt: Date;
}
