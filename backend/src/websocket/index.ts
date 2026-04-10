import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import { AuthService } from '../services/authService';
import { getRedis } from '../config/redis';
import { logger } from '../utils/logger';

let io: Server;

export function setupWebSocket(httpServer: HttpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.FRONTEND_URL || 'http://localhost:5173',
      methods: ['GET', 'POST'],
      credentials: true,
    },
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  const authService = new AuthService();

  // Authentication middleware
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.replace('Bearer ', '');
      if (!token) {
        return next(new Error('Authentication required'));
      }

      const user = await authService.validateToken(token);
      if (!user) {
        return next(new Error('Invalid token'));
      }

      (socket as any).user = user;
      next();
    } catch (error) {
      next(new Error('Authentication failed'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const user = (socket as any).user;
    logger.info('WebSocket client connected', { userId: user.id, role: user.role });

    // Join role-based rooms
    socket.join(`user:${user.id}`);
    socket.join(`role:${user.role}`);
    if (user.tenantId) socket.join(`tenant:${user.tenantId}`);
    if (user.schoolId) socket.join(`school:${user.schoolId}`);

    // Handle dashboard subscription
    socket.on('subscribe:dashboard', (data) => {
      const room = `dashboard:${data.type}:${data.id}`;
      socket.join(room);
      logger.debug('Client subscribed to dashboard', { userId: user.id, room });
    });

    socket.on('unsubscribe:dashboard', (data) => {
      const room = `dashboard:${data.type}:${data.id}`;
      socket.leave(room);
    });

    // Handle attendance feed subscription
    socket.on('subscribe:attendance', (data) => {
      if (data.sessionId) {
        socket.join(`attendance:session:${data.sessionId}`);
      } else if (data.schoolId) {
        socket.join(`attendance:school:${data.schoolId}`);
      }
    });

    socket.on('disconnect', () => {
      logger.debug('WebSocket client disconnected', { userId: user.id });
    });
  });

  // Subscribe to Redis pub/sub for real-time events
  setupRedisPubSub();

  return io;
}

function setupRedisPubSub() {
  const subscriber = getRedis().duplicate();
  subscriber.subscribe('attendance:update', 'notification:broadcast', 'device:status');

  subscriber.on('message', (channel: string, message: string) => {
    try {
      const data = JSON.parse(message);

      switch (channel) {
        case 'attendance:update':
          // Broadcast to relevant dashboard rooms
          if (data.sessionId) {
            io.to(`attendance:session:${data.sessionId}`).emit('attendance:update', data);
          }
          if (data.schoolId) {
            io.to(`attendance:school:${data.schoolId}`).emit('attendance:update', data);
            io.to(`dashboard:school:${data.schoolId}`).emit('dashboard:update', data);
          }
          break;

        case 'device:status':
          if (data.schoolId) {
            io.to(`school:${data.schoolId}`).emit('device:status', data);
          }
          break;
      }
    } catch (error) {
      logger.error('Error processing Redis pub/sub message', { channel, error });
    }
  });

  // Also handle per-user notifications
  const notifSubscriber = getRedis().duplicate();
  notifSubscriber.psubscribe('notification:*');

  notifSubscriber.on('pmessage', (pattern: string, channel: string, message: string) => {
    const userId = channel.replace('notification:', '');
    try {
      const data = JSON.parse(message);
      io.to(`user:${userId}`).emit('notification', data);
    } catch (error) {
      logger.error('Error sending notification via WebSocket', { channel, error });
    }
  });
}

export function getIO(): Server {
  if (!io) throw new Error('WebSocket server not initialized');
  return io;
}

// Helper to emit events
export function emitToSchool(schoolId: string, event: string, data: any) {
  if (io) io.to(`school:${schoolId}`).emit(event, data);
}

export function emitToUser(userId: string, event: string, data: any) {
  if (io) io.to(`user:${userId}`).emit(event, data);
}

export function emitToTenant(tenantId: string, event: string, data: any) {
  if (io) io.to(`tenant:${tenantId}`).emit(event, data);
}
