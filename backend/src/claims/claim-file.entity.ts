import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Claim } from './claim.entity';
import { User } from '../users/user.entity';

export enum ClaimFileType {
  IMAGE = 'IMAGE',
  VIDEO = 'VIDEO',
  DOCUMENT = 'DOCUMENT',
}

@Entity('claim_files')
export class ClaimFile {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'claim_id' })
  claimId: number;

  @ManyToOne(() => Claim, (claim) => claim.files, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'claim_id' })
  claim: Claim;

  @Column({ type: 'varchar', name: 'file_type' })
  fileType: ClaimFileType;

  @Column({ name: 'storage_path' })
  storagePath: string;

  @Column({ name: 'original_name' })
  originalName: string;

  @Column({ name: 'mime_type' })
  mimeType: string;

  @Column({ type: 'int', name: 'size_bytes' })
  sizeBytes: number;

  @Column({ name: 'uploaded_by' })
  uploadedBy: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'uploaded_by' })
  uploadedByUser: User;

  @CreateDateColumn()
  createdAt: Date;
}
