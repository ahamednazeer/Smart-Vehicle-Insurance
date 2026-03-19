import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../users/user.entity';
import { Vehicle } from '../vehicles/vehicle.entity';
import { Policy } from '../policies/policy.entity';
import { ClaimFile } from './claim-file.entity';
import { AIReport } from '../ai/ai-report.entity';
import { FraudAssessment } from '../fraud/fraud-assessment.entity';

export enum ClaimStatus {
  CREATED = 'CREATED',
  AI_PROCESSING = 'AI_PROCESSING',
  AI_COMPLETED = 'AI_COMPLETED',
  AI_FAILED = 'AI_FAILED',
  STAFF_REVIEW = 'STAFF_REVIEW',
  APPROVED = 'APPROVED',
  BANK_DETAILS_PENDING = 'BANK_DETAILS_PENDING',
  BANK_DETAILS_SUBMITTED = 'BANK_DETAILS_SUBMITTED',
  REJECTED = 'REJECTED',
  COMPLETED = 'COMPLETED',
}

@Entity('claims')
export class Claim {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true, name: 'claim_number' })
  claimNumber: string;

  @Column({ name: 'user_id' })
  userId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'vehicle_id' })
  vehicleId: number;

  @ManyToOne(() => Vehicle, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'vehicle_id' })
  vehicle: Vehicle;

  @Column({ name: 'policy_id' })
  policyId: number;

  @ManyToOne(() => Policy, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'policy_id' })
  policy: Policy;

  @Column({ type: 'datetime', name: 'accident_at' })
  accidentAt: Date;

  @Column({ type: 'text', name: 'accident_location' })
  accidentLocation: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'varchar', default: ClaimStatus.CREATED })
  status: ClaimStatus;

  @Column({ type: 'float', nullable: true, name: 'ai_estimated_amount' })
  aiEstimatedAmount?: number;

  @Column({ type: 'float', nullable: true, name: 'final_amount' })
  finalAmount?: number;

  @Column({ type: 'text', nullable: true, name: 'staff_decision_note' })
  staffDecisionNote?: string;

  @Column({ type: 'varchar', nullable: true, name: 'bank_account_holder' })
  bankAccountHolder?: string;

  @Column({ type: 'varchar', nullable: true, name: 'bank_name' })
  bankName?: string;

  @Column({ type: 'varchar', nullable: true, name: 'bank_ifsc_code' })
  bankIfscCode?: string;

  @Column({ type: 'varchar', nullable: true, name: 'bank_account_number', select: false })
  bankAccountNumber?: string;

  @Column({ type: 'varchar', nullable: true, name: 'bank_account_number_masked' })
  bankAccountNumberMasked?: string;

  @Column({ type: 'datetime', nullable: true, name: 'bank_details_submitted_at' })
  bankDetailsSubmittedAt?: Date;

  @OneToMany(() => ClaimFile, (claimFile) => claimFile.claim)
  files: ClaimFile[];

  @OneToOne(() => AIReport, (aiReport) => aiReport.claim)
  aiReport?: AIReport;

  @OneToOne(() => FraudAssessment, (fraudAssessment) => fraudAssessment.claim)
  fraudAssessment?: FraudAssessment;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
