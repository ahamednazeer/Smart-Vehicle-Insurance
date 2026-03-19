import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../users/user.entity';
import { Vehicle } from '../vehicles/vehicle.entity';
import { Claim } from '../claims/claim.entity';

export enum PolicyStatus {
  ACTIVE = 'ACTIVE',
  EXPIRED = 'EXPIRED',
  CANCELLED = 'CANCELLED',
}

export enum PolicyRegistrationZone {
  A = 'A',
  B = 'B',
  C = 'C',
}

export enum PolicyAddOn {
  ZERO_DEP = 'ZERO_DEP',
  ENGINE_PROTECT = 'ENGINE_PROTECT',
  ROAD_ASSIST = 'ROAD_ASSIST',
  CONSUMABLES = 'CONSUMABLES',
  KEY_REPLACEMENT = 'KEY_REPLACEMENT',
  RETURN_TO_INVOICE = 'RETURN_TO_INVOICE',
}

@Entity('policies')
export class Policy {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true, name: 'policy_number' })
  policyNumber: string;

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

  @Column({ type: 'float', name: 'premium_amount' })
  premiumAmount: number;

  @Column({ type: 'float', name: 'coverage_amount' })
  coverageAmount: number;

  @Column({ type: 'float', name: 'idv_amount' })
  idvAmount: number;

  @Column({ type: 'float', name: 'no_claim_bonus_percent', default: 0 })
  noClaimBonusPercent: number;

  @Column({
    type: 'varchar',
    name: 'registration_zone',
    default: PolicyRegistrationZone.B,
  })
  registrationZone: PolicyRegistrationZone;

  @Column({ type: 'text', nullable: true, name: 'add_ons_json' })
  addOnsJson?: string;

  @Column({ type: 'float', name: 'deductible_amount', default: 0 })
  deductibleAmount: number;

  @Column({ type: 'int', name: 'policy_tenure_years', default: 1 })
  policyTenureYears: number;

  @Column({ type: 'datetime', name: 'start_date' })
  startDate: Date;

  @Column({ type: 'datetime', name: 'end_date' })
  endDate: Date;

  @Column({ type: 'varchar', default: PolicyStatus.ACTIVE })
  status: PolicyStatus;

  @OneToMany(() => Claim, (claim) => claim.policy)
  claims: Claim[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
