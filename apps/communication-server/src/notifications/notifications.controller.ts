import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  Put,
} from '@nestjs/common';
import { CommunicationGateway } from '../communication/communication.gateway';
import { JwtAuthService } from '../shared/auth/jwt-auth.service';
import { CreateNotificationDto } from './dto/create-notification.dto';
import { NotificationsService } from './notifications.service';

@Controller('api/notifications')
export class NotificationsController {
  constructor(
    private readonly communicationGateway: CommunicationGateway,
    private readonly notificationsService: NotificationsService,
    private readonly jwtAuthService: JwtAuthService,
  ) {}

  private validateBaseNotification(
    dto: Partial<CreateNotificationDto> | undefined | null,
  ): void {
    if (
      !dto ||
      typeof dto.senderUserId !== 'number' ||
      !Number.isFinite(dto.senderUserId) ||
      typeof dto.message !== 'string' ||
      !dto.message.trim() ||
      typeof dto.type !== 'string' ||
      !dto.type.trim() ||
      typeof dto.category !== 'string' ||
      !dto.category.trim()
    ) {
      throw new BadRequestException(
        'senderUserId, message, type, category가 모두 필요합니다.',
      );
    }
  }

  @Post('create')
  async createNotification(
    @Body() createNotificationDto: CreateNotificationDto,
    @Headers('authorization') authorization?: string,
    @Headers('cookie') cookie?: string,
  ) {
    this.jwtAuthService.requireAdmin(authorization, cookie);
    this.validateBaseNotification(createNotificationDto);
    if (
      typeof createNotificationDto.targetUserId !== 'number' ||
      !Number.isFinite(createNotificationDto.targetUserId)
    ) {
      throw new BadRequestException('유효한 targetUserId가 필요합니다.');
    }

    const savedNotification =
      await this.notificationsService.createNotification(createNotificationDto);

    if (createNotificationDto.targetUserId) {
      this.communicationGateway.sendNotificationToUser(
        createNotificationDto.targetUserId.toString(),
        savedNotification,
      );
    }

    return {
      success: true,
      message: 'Notification saved and sent successfully',
      notification: savedNotification,
    };
  }

  @Get('user/:userId')
  async getUserNotifications(
    @Param('userId', ParseIntPipe) userId: number,
    @Headers('authorization') authorization?: string,
    @Headers('cookie') cookie?: string,
  ) {
    this.jwtAuthService.requireUserAccess(authorization, cookie, userId);
    const notifications =
      await this.notificationsService.getUserNotifications(userId);
    return { notifications };
  }

  @Put(':id/read')
  async markAsRead(
    @Param('id') id: string,
    @Headers('authorization') authorization?: string,
    @Headers('cookie') cookie?: string,
  ) {
    const identity = this.jwtAuthService.requireIdentity(authorization, cookie);
    const notification = await this.notificationsService.getNotification(id);
    if (!notification) {
      throw new NotFoundException('Notification not found');
    }
    if (
      !this.jwtAuthService.canAccessUser(identity, notification.targetUserId)
    ) {
      throw new ForbiddenException('Cannot access another user');
    }

    await this.notificationsService.markAsRead(id);
    return { success: true };
  }

  @Get('user/:userId/unread-count')
  async getUnreadCount(
    @Param('userId', ParseIntPipe) userId: number,
    @Headers('authorization') authorization?: string,
    @Headers('cookie') cookie?: string,
  ) {
    this.jwtAuthService.requireUserAccess(authorization, cookie, userId);
    const count = await this.notificationsService.getUnreadCount(userId);
    return { unreadCount: count };
  }

  @Post('admin/create')
  async createAdminNotification(
    @Body() createNotificationDto: CreateNotificationDto,
    @Headers('authorization') authorization?: string,
    @Headers('cookie') cookie?: string,
  ) {
    this.jwtAuthService.requireAdmin(authorization, cookie);
    this.validateBaseNotification(createNotificationDto);
    if (
      typeof createNotificationDto.targetUserId !== 'number' ||
      !Number.isFinite(createNotificationDto.targetUserId)
    ) {
      throw new BadRequestException('유효한 targetUserId가 필요합니다.');
    }
    const savedNotification =
      await this.notificationsService.createNotification(createNotificationDto);
    this.communicationGateway.sendNotificationToAdminGroup(savedNotification);

    return {
      success: true,
      message: 'Admin notification broadcasted successfully',
      notification: savedNotification,
    };
  }

  @Post('broadcast')
  async broadcastNotification(
    @Body()
    dto: CreateNotificationDto & { targetUserIds?: number[] },
    @Headers('authorization') authorization?: string,
    @Headers('cookie') cookie?: string,
  ) {
    this.jwtAuthService.requireAdmin(authorization, cookie);
    this.validateBaseNotification(dto);

    if (Array.isArray(dto.targetUserIds) && dto.targetUserIds.length > 0) {
      const uniqueIds = Array.from(
        new Set(
          dto.targetUserIds
            .map((id) => Number(id))
            .filter((id) => Number.isFinite(id) && id > 0),
        ),
      );
      if (uniqueIds.length === 0) {
        throw new BadRequestException(
          '유효한 targetUserIds가 최소 1개 이상 필요합니다.',
        );
      }
      const savedList = await Promise.all(
        uniqueIds.map((targetUserId) =>
          this.notificationsService.createNotification({
            senderUserId: dto.senderUserId,
            targetUserId,
            message: dto.message,
            type: dto.type,
            category: dto.category,
            link: dto.link,
          }),
        ),
      );

      for (const saved of savedList) {
        this.communicationGateway.sendNotificationToUser(
          String(saved.targetUserId),
          saved,
        );
      }

      return {
        success: true,
        message: 'Broadcast notification sent successfully',
        count: savedList.length,
        notifications: savedList,
      };
    }

    if (
      typeof dto?.targetUserId !== 'number' ||
      !Number.isFinite(dto.targetUserId)
    ) {
      throw new BadRequestException(
        'targetUserIds 또는 유효한 targetUserId가 필요합니다.',
      );
    }

    const savedNotification =
      await this.notificationsService.createNotification(dto);
    this.communicationGateway.broadcastNotification(savedNotification);

    return {
      success: true,
      message: 'Broadcast notification sent successfully',
      notification: savedNotification,
    };
  }
}
