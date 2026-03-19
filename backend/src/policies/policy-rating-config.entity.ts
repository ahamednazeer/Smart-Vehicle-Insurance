import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('policy_rating_configs')
export class PolicyRatingConfig {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ default: 'INDIA' })
  market: string;

  @Column({ default: 'INR' })
  currency: string;

  @Column({ type: 'int', default: 1 })
  version: number;

  @Column({ name: 'config_json', type: 'text' })
  configJson: string;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
