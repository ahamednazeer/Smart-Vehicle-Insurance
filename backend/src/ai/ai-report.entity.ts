import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Claim } from '../claims/claim.entity';

export enum DamageSeverity {
  MINOR = 'MINOR',
  MODERATE = 'MODERATE',
  SEVERE = 'SEVERE',
}

@Entity('ai_reports')
export class AIReport {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'claim_id', unique: true })
  claimId: number;

  @OneToOne(() => Claim, (claim) => claim.aiReport, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'claim_id' })
  claim: Claim;

  @Column({ name: 'damage_type' })
  damageType: string;

  @Column({ type: 'varchar' })
  severity: DamageSeverity;

  @Column({ type: 'float', name: 'estimated_repair_cost' })
  estimatedRepairCost: number;

  @Column({ type: 'float', name: 'confidence_score', default: 0.5 })
  confidenceScore: number;

  @Column({ name: 'model_used' })
  modelUsed: string;

  @Column({ type: 'text', name: 'raw_result_json' })
  rawResultJson: string;

  @CreateDateColumn({ name: 'analyzed_at' })
  analyzedAt: Date;
}
