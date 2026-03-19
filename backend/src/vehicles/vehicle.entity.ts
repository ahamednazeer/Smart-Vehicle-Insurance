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
import { Policy } from '../policies/policy.entity';
import { Claim } from '../claims/claim.entity';

@Entity('vehicles')
export class Vehicle {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'user_id' })
  userId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ unique: true, name: 'vehicle_number' })
  vehicleNumber: string;

  @Column()
  manufacturer: string;

  @Column()
  model: string;

  @Column({ type: 'int' })
  year: number;

  @Column({ name: 'vehicle_type' })
  vehicleType: string;

  @OneToMany(() => Policy, (policy) => policy.vehicle)
  policies: Policy[];

  @OneToMany(() => Claim, (claim) => claim.vehicle)
  claims: Claim[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
