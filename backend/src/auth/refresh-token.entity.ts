import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../users/user.entity';

@Entity('refresh_tokens')
@Index('IDX_refresh_tokens_user_id', ['userId'])
@Index('UQ_refresh_tokens_token_hash', ['tokenHash'], { unique: true })
export class RefreshToken {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'user_id' })
  userId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'token_hash' })
  tokenHash: string;

  @Column({ type: 'datetime', name: 'expires_at' })
  expiresAt: Date;

  @Column({ type: 'datetime', name: 'revoked_at', nullable: true })
  revokedAt?: Date | null;

  @Column({ type: 'text', name: 'revoked_reason', nullable: true })
  revokedReason?: string | null;

  @Column({ type: 'int', name: 'replaced_by_token_id', nullable: true })
  replacedByTokenId?: number | null;

  @ManyToOne(() => RefreshToken, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'replaced_by_token_id' })
  replacedByToken?: RefreshToken | null;

  @Column({ type: 'varchar', name: 'created_by_ip', nullable: true })
  createdByIp?: string | null;

  @Column({ type: 'text', name: 'user_agent', nullable: true })
  userAgent?: string | null;

  @Column({ type: 'datetime', name: 'last_used_at', nullable: true })
  lastUsedAt?: Date | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
