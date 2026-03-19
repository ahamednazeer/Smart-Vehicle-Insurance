import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Claim } from '../claims/claim.entity';

export enum FraudRiskLevel {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
}

@Entity('fraud_assessments')
export class FraudAssessment {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'claim_id', unique: true })
  claimId: number;

  @OneToOne(() => Claim, (claim) => claim.fraudAssessment, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'claim_id' })
  claim: Claim;

  @Column({ type: 'float', name: 'risk_score' })
  riskScore: number;

  @Column({ type: 'varchar', name: 'risk_level' })
  riskLevel: FraudRiskLevel;

  @Column({ type: 'text', name: 'triggered_rules_json' })
  triggeredRulesJson: string;

  @Column({ type: 'text' })
  summary: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
