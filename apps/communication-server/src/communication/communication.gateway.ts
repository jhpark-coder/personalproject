import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { ChatMessageDto, ChatUserDto } from '../chat/dto/chat-message.dto';
import { ChatService } from '../chat/chat.service';
import { Notification } from '../shared/schemas/notification.schema';
import { AuthIdentity, JwtAuthService } from '../shared/auth/jwt-auth.service';
import { resolveCorsOrigins } from '../shared/config/app.config';

@WebSocketGateway({
  cors: {
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      if (!origin) {
        callback(null, true);
        return;
      }
      const allowedOrigins = resolveCorsOrigins();
      callback(null, allowedOrigins.includes(origin));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-XSRF-TOKEN'],
  },
})
export class CommunicationGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  constructor(
    private readonly chatService: ChatService,
    private readonly jwtAuthService: JwtAuthService,
  ) {}

  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger('CommunicationGateway');

  afterInit() {
    this.logger.log('Communication socket server initialized.');
  }

  handleConnection(client: Socket) {
    const identity = this.jwtAuthService.getSocketIdentity(
      client.handshake.auth,
      client.handshake.headers?.authorization,
      client.handshake.headers?.cookie,
    );

    if (!identity) {
      this.logger.warn(`Unauthenticated socket rejected: ${client.id}`);
      client.disconnect(true);
      return;
    }

    client.data.auth = identity;
    client.join(identity.userId);
    this.logger.log(`Client ${client.id} joined user room ${identity.userId}.`);

    if (this.jwtAuthService.isAdmin(identity)) {
      client.join('admin');
      this.server.emit('adminOnline');
    } else {
      client.join(this.chatUsername(identity.userId));
    }
  }

  private emitAdminOfflineIfNoneLeft(excludeSocketId?: string) {
    const adminRoom = this.server?.sockets?.adapter?.rooms?.get('admin');
    if (!adminRoom) {
      this.server.emit('adminOffline');
      return;
    }
    const remainingAdmins = [...adminRoom].filter(
      (socketId) => socketId !== excludeSocketId,
    );
    if (remainingAdmins.length === 0) {
      this.server.emit('adminOffline');
    }
  }

  handleDisconnect(client: Socket) {
    const identity = this.getSocketIdentity(client);

    if (this.jwtAuthService.isAdmin(identity)) {
      this.emitAdminOfflineIfNoneLeft(client.id);
    }

    const disconnectedUser = this.chatService.removeOnlineUserBySocketId(
      client.id,
    );
    if (disconnectedUser) {
      this.server.to('admin').emit('userDisconnected', {
        sender: disconnectedUser,
        content: `${disconnectedUser} 님의 연결이 종료되었습니다.`,
        type: 'LEAVE',
        timestamp: new Date().toISOString(),
      });
    }
  }

  @SubscribeMessage('joinChat')
  async handleJoinChat(
    @MessageBody() data: ChatUserDto,
    @ConnectedSocket() client: Socket,
  ) {
    const identity = this.getSocketIdentity(client);
    if (!identity) {
      return { status: 'unauthorized', message: '인증이 필요합니다.' };
    }

    if (this.jwtAuthService.isAdmin(identity)) {
      this.logger.log(
        `Admin joinChat attempt blocked: ${data?.sender || identity.userId}`,
      );
      return {
        status: 'blocked',
        message: '관리자는 일반 사용자로 입장할 수 없습니다.',
      };
    }

    const sender = this.chatUsername(identity.userId);
    client.join(sender);
    this.chatService.addOnlineUser(sender, client.id);

    this.server.to('admin').emit('userJoined', {
      sender,
      content: `${sender} 님이 문의를 시작했습니다.`,
      type: 'JOIN',
      timestamp: new Date().toISOString(),
    });

    return { status: 'joined', user: sender };
  }

  @SubscribeMessage('joinAsAdmin')
  async handleJoinAsAdmin(
    @MessageBody() data: ChatUserDto,
    @ConnectedSocket() client: Socket,
  ) {
    const identity = this.getSocketIdentity(client);
    if (!this.jwtAuthService.isAdmin(identity)) {
      return {
        status: 'blocked',
        message: '관리자 권한이 필요합니다.',
      };
    }

    client.join('admin');
    this.logger.log(
      `Admin ${data?.sender || identity?.userId} joined admin room.`,
    );
    this.server.emit('adminOnline');

    const onlineUsers = this.chatService.getOnlineUsers();
    client.emit('onlineUsers', onlineUsers);

    return { status: 'joined', role: 'admin' };
  }

  @SubscribeMessage('leaveAsAdmin')
  async handleLeaveAsAdmin(@ConnectedSocket() client: Socket) {
    const identity = this.getSocketIdentity(client);
    if (!this.jwtAuthService.isAdmin(identity)) {
      return {
        status: 'blocked',
        message: '관리자 권한이 필요합니다.',
      };
    }

    client.leave('admin');
    this.emitAdminOfflineIfNoneLeft(client.id);
    return { status: 'left', role: 'admin' };
  }

  @SubscribeMessage('sendMessage')
  async handleSendMessage(
    @MessageBody() data: ChatMessageDto,
    @ConnectedSocket() client: Socket,
  ) {
    const identity = this.getSocketIdentity(client);
    if (!identity) {
      return { status: 'unauthorized', message: '인증이 필요합니다.' };
    }

    if (!data || typeof data.content !== 'string' || !data.content.trim()) {
      return { status: 'invalid', message: '메시지 내용이 필요합니다.' };
    }
    if (data.content.length > 4000) {
      return {
        status: 'invalid',
        message: '메시지는 4000자를 초과할 수 없습니다.',
      };
    }

    const isAdmin = this.jwtAuthService.isAdmin(identity);
    const allowedTypes = new Set(['CHAT', 'JOIN', 'LEAVE']);
    const messageType =
      isAdmin && allowedTypes.has(data.type) ? data.type : 'CHAT';

    const messageData: ChatMessageDto = isAdmin
      ? {
          sender:
            typeof data.sender === 'string' && data.sender.trim()
              ? data.sender.trim()
              : `관리자_${identity.userId}`,
          content: data.content,
          type: messageType,
          recipient:
            typeof data.recipient === 'string' && data.recipient.trim()
              ? data.recipient.trim()
              : null,
        }
      : {
          sender: this.chatUsername(identity.userId),
          content: data.content,
          type: 'CHAT',
          recipient: null,
        };

    const savedMessage = await this.chatService.saveMessage(messageData);
    const messageWithAdminFlag = { ...savedMessage, isAdmin };

    if (messageData.recipient) {
      this.server
        .to(messageData.recipient)
        .emit('adminReply', messageWithAdminFlag);
      this.server.to('admin').emit('adminReply', messageWithAdminFlag);
    } else if (isAdmin) {
      this.server.to('admin').emit('adminReply', messageWithAdminFlag);
    } else {
      this.server.to('admin').emit('userMessage', messageWithAdminFlag);
      this.server
        .to(messageData.sender)
        .emit('chatMessage', messageWithAdminFlag);
    }

    return messageWithAdminFlag;
  }

  @SubscribeMessage('getHistory')
  async handleGetHistory(
    @MessageBody() data: { userId?: string },
    @ConnectedSocket() client: Socket,
  ) {
    const identity = this.getSocketIdentity(client);
    if (!identity) {
      client.emit('error', { message: '인증이 필요합니다.' });
      return;
    }

    const requestedUserId = data?.userId;
    if (!requestedUserId) {
      client.emit('error', { message: '사용자 ID가 필요합니다.' });
      return;
    }

    if (!this.canAccessChatUser(identity, requestedUserId)) {
      client.emit('error', {
        message: '다른 사용자의 채팅 내역을 볼 수 없습니다.',
      });
      return;
    }

    const history = await this.chatService.getChatHistory(requestedUserId);
    client.emit('chatHistory', { userId: requestedUserId, history });
  }

  @SubscribeMessage('getAllChatUsers')
  async handleGetAllChatUsers(@ConnectedSocket() client: Socket) {
    const identity = this.getSocketIdentity(client);
    if (!this.jwtAuthService.isAdmin(identity)) {
      client.emit('error', { message: '관리자 권한이 필요합니다.' });
      return;
    }

    const allUsers = await this.chatService.getAllChatUsers();
    client.emit('allChatUsers', allUsers);
  }

  @SubscribeMessage('getUserLastMessage')
  async handleGetUserLastMessage(
    @MessageBody() data: { userId?: string },
    @ConnectedSocket() client: Socket,
  ) {
    const identity = this.getSocketIdentity(client);
    if (!this.jwtAuthService.isAdmin(identity)) {
      client.emit('error', { message: '관리자 권한이 필요합니다.' });
      return;
    }

    if (!data?.userId) {
      client.emit('error', { message: '사용자 ID가 필요합니다.' });
      return;
    }

    const lastMessage = await this.chatService.getUserLastMessage(data.userId);
    client.emit('userLastMessage', { userId: data.userId, lastMessage });
  }

  @SubscribeMessage('getOnlineUsers')
  async handleGetOnlineUsers(@ConnectedSocket() client: Socket) {
    const identity = this.getSocketIdentity(client);
    if (!this.jwtAuthService.isAdmin(identity)) {
      client.emit('error', { message: '관리자 권한이 필요합니다.' });
      return;
    }

    const onlineUsers = this.chatService.getOnlineUsers();
    client.emit('onlineUsers', onlineUsers);
  }

  @SubscribeMessage('checkAdminStatus')
  async handleCheckAdminStatus(@ConnectedSocket() client: Socket) {
    const identity = this.getSocketIdentity(client);
    if (!identity) {
      client.emit('error', { message: '인증이 필요합니다.' });
      return;
    }

    const adminRoom = this.server.sockets.adapter.rooms.get('admin');
    const hasAdminOnline = adminRoom && adminRoom.size > 0;

    if (hasAdminOnline) {
      client.emit('adminOnline');
    } else {
      client.emit('adminOffline');
    }
  }

  @SubscribeMessage('subscribe')
  async handleSubscribe(
    @MessageBody() data: { userId?: string },
    @ConnectedSocket() client: Socket,
  ) {
    const identity = this.getSocketIdentity(client);
    if (!identity) {
      client.emit('error', { message: '인증이 필요합니다.' });
      return;
    }

    const targetUserId =
      this.jwtAuthService.isAdmin(identity) && data?.userId
        ? data.userId
        : identity.userId;
    client.join(String(targetUserId));
  }

  public sendNotificationToUser(userId: string, notification: Notification) {
    this.server.to(String(userId)).emit('newNotification', notification);
  }

  public sendNotificationToAdminGroup(notification: Notification) {
    this.server.to('admin').emit('newNotification', notification);
  }

  public broadcastNotification(notification: Notification) {
    this.server.emit('broadcastNotification', notification);
  }

  private getSocketIdentity(client: Socket): AuthIdentity | null {
    const identity = (client.data?.auth as AuthIdentity | undefined) || null;
    if (!identity) {
      return null;
    }
    if (
      typeof identity.exp === 'number' &&
      Math.floor(Date.now() / 1000) >= identity.exp
    ) {
      client.disconnect(true);
      return null;
    }
    return identity;
  }

  private chatUsername(userId: string): string {
    return `사용자_${userId}`;
  }

  private canAccessChatUser(identity: AuthIdentity, userId: string): boolean {
    return (
      this.jwtAuthService.isAdmin(identity) ||
      identity.userId === userId ||
      this.chatUsername(identity.userId) === userId
    );
  }
}
