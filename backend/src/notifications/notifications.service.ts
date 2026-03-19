import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Notification,
  NotificationChannel,
  NotificationDeliveryStatus,
} from './notification.entity';

interface CreateNotificationInput {
  userId: number;
  eventType: string;
  message: string;
  channel?: NotificationChannel;
}

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private readonly notificationsRepository: Repository<Notification>,
  ) {}

  async create(input: CreateNotificationInput): Promise<Notification> {
    const notification = this.notificationsRepository.create({
      ...input,
      channel: input.channel ?? NotificationChannel.IN_APP,
      status: NotificationDeliveryStatus.SENT,
      sentAt: new Date(),
    });

    return this.notificationsRepository.save(notification);
  }

  async listForUser(userId: number): Promise<Notification[]> {
    return this.notificationsRepository.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
  }

  async markRead(userId: number, id: number): Promise<Notification> {
    const notification = await this.notificationsRepository.findOne({ where: { id } });
    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    if (notification.userId !== userId) {
      throw new ForbiddenException('Cannot modify this notification');
    }

    notification.isRead = true;
    return this.notificationsRepository.save(notification);
  }
}
