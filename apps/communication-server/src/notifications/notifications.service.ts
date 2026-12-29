import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  Notification,
  NotificationDocument,
} from '../shared/schemas/notification.schema';
import { CreateNotificationDto } from './dto/create-notification.dto';

function sanitizeLink(link?: string): string | undefined {
  if (!link || typeof link !== 'string') return undefined;
  const trimmed = link.trim();
  if (!trimmed) return undefined;
  if (
    (trimmed.startsWith('/') && !trimmed.startsWith('//')) ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  ) {
    return trimmed;
  }
  return undefined;
}

@Injectable()
export class NotificationsService {
  constructor(
    @InjectModel(Notification.name)
    private notificationModel: Model<NotificationDocument>,
  ) {}

  // Spring Boot에서 보낸 알림을 MongoDB에 저장
  async createNotification(
    createNotificationDto: CreateNotificationDto,
  ): Promise<Notification> {
    const safeLink = sanitizeLink(createNotificationDto.link);
    const payload: Record<string, unknown> = {
      senderUserId: createNotificationDto.senderUserId,
      targetUserId: createNotificationDto.targetUserId,
      message: createNotificationDto.message,
      type: createNotificationDto.type,
      category: createNotificationDto.category,
      isRead: false,
      createdAt: new Date(),
    };
    if (safeLink) {
      payload.link = safeLink;
    }

    const notification = new this.notificationModel(payload);
    return await notification.save();
  }

  // 사용자의 알림 목록 조회
  async getUserNotifications(userId: number): Promise<Notification[]> {
    return this.notificationModel
      .find({ targetUserId: userId })
      .sort({ createdAt: -1 })
      .limit(100)
      .exec();
  }

  async getNotification(notificationId: string): Promise<Notification | null> {
    if (!Types.ObjectId.isValid(notificationId)) {
      return null;
    }
    return this.notificationModel.findById(notificationId).exec();
  }

  // 알림 읽음 처리
  async markAsRead(notificationId: string): Promise<void> {
    await this.notificationModel.findByIdAndUpdate(notificationId, {
      isRead: true,
    });
  }

  // 읽지 않은 알림 개수 조회
  async getUnreadCount(userId: number): Promise<number> {
    return this.notificationModel.countDocuments({
      targetUserId: userId,
      isRead: false,
    });
  }
}
