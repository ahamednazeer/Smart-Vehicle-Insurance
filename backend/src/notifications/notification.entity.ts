import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../users/user.entity';

export enum NotificationChannel {
  IN_APP = 'IN_APP',
  EMAIL = 'EMAIL',
  SMS = 'SMS',
}

export enum NotificationDeliveryStatus {
  PENDING = 'PENDING',
  SENT = 'SENT',
  FAILED = 'FAILED',
}

@Entity('notifications')
export class Notification {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'user_id' })
  userId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ type: 'varchar', default: NotificationChannel.IN_APP })
  channel: NotificationChannel;

  @Column({ name: 'event_type' })
  eventType: string;

  @Column({ type: 'text' })
  message: string;

  @Column({ type: 'varchar', default: NotificationDeliveryStatus.SENT })
  status: NotificationDeliveryStatus;

  @Column({ name: 'is_read', default: false })
  isRead: boolean;

  @Column({ type: 'datetime', nullable: true, name: 'sent_at' })
  sentAt?: Date;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
