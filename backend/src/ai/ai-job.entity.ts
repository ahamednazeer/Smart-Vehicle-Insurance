import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Claim } from '../claims/claim.entity';

export enum AIJobStatus {
  QUEUED = 'QUEUED',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

@Entity('ai_jobs')
export class AIJob {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'claim_id', unique: true })
  claimId: number;

  @ManyToOne(() => Claim, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'claim_id' })
  claim: Claim;

  @Column({ type: 'varchar', default: AIJobStatus.QUEUED })
  status: AIJobStatus;

  @Column({ type: 'int', default: 0 })
  attempts: number;

  @Column({ type: 'int', name: 'max_attempts', default: 3 })
  maxAttempts: number;

  @Column({ type: 'datetime', name: 'run_at' })
  runAt: Date;

  @Column({ type: 'datetime', nullable: true, name: 'locked_at' })
  lockedAt: Date | null;

  @Column({ type: 'datetime', nullable: true, name: 'finished_at' })
  finishedAt: Date | null;

  @Column({ type: 'text', nullable: true, name: 'last_error' })
  lastError: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
