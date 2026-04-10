import express from 'express';
import { createServer } from 'http';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { config } from './config';
import { initDatabase, closeDatabase } from './config/database';
import { getRedis, closeRedis } from './config/redis';
import { logger, createRequestLogger } from './utils/logger';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { requestId } from './middleware/requestId';
import { apiRateLimiter } from './middleware/rateLimiter';
import { metricsMiddleware } from './routes/metricsRoutes';
import { setupWebSocket } from './websocket';
import { AuthService } from './services/authService';

// Routes
import authRoutes from './routes/authRoutes';
import attendanceRoutes from './routes/attendanceRoutes';
import analyticsRoutes from './routes/analyticsRoutes';
import userRoutes from './routes/userRoutes';
import deviceRoutes from './routes/deviceRoutes';
import schoolRoutes from './routes/schoolRoutes';
import reportRoutes from './routes/reportRoutes';
import leaveRoutes from './routes/leaveRoutes';
import holidayRoutes from './routes/holidayRoutes';
import notificationRoutes from './routes/notificationRoutes';
import importExportRoutes from './routes/importExportRoutes';
import platformRoutes from './routes/platformRoutes';
import metricsRoutes from './routes/metricsRoutes';

const app = express();
const httpServer = createServer(app);

// Trust proxy (for rate limiter behind reverse proxy)
app.set('trust proxy', 1);

// Security middleware
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'", 'ws:', 'wss:'],
      },
    },
    crossOriginEmbedderPolicy: false,
  }),
);

app.use(
  cors({
    origin: config.frontendUrl,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-Request-ID'],
  }),
);

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Request tracking
app.use(requestId);
app.use(createRequestLogger());
app.use(metricsMiddleware);

// Rate limiting
app.use('/api/', apiRateLimiter);

// Auth middleware for protected routes
const authService = new AuthService();

async function authMiddleware(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
) {
  // Skip auth for public routes
  const publicPaths = [
    '/api/v1/auth/login',
    '/api/v1/auth/password-reset',
    '/api/v1/auth/refresh',
    '/health',
    '/metrics',
  ];
  if (publicPaths.some((p) => req.path.startsWith(p))) {
    return next();
  }
  // Also skip for device endpoints
  if (
    req.path.startsWith('/api/v1/devices/heartbeat') ||
    req.path.startsWith('/api/v1/devices/time-check') ||
    req.path.startsWith('/api/v1/attendance/scan') ||
    req.path.startsWith('/api/v1/attendance/sync')
  ) {
    return next();
  }

  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    const token = authHeader.substring(7);
    const user = await authService.validateToken(token);
    if (!user) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }
    (req as any).user = user;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Authentication failed' });
  }
}

app.use(authMiddleware);

// API routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/attendance', attendanceRoutes);
app.use('/api/v1/analytics', analyticsRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/devices', deviceRoutes);
app.use('/api/v1/schools', schoolRoutes);
app.use('/api/v1/reports', reportRoutes);
app.use('/api/v1/leaves', leaveRoutes);
app.use('/api/v1/holidays', holidayRoutes);
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1/import-export', importExportRoutes);
app.use('/api/v1/platform', platformRoutes);

// Metrics
app.use('/', metricsRoutes);

// Health check
app.get('/health', async (req, res) => {
  try {
    const { getDb } = await import('./config/database');
    await getDb().raw('SELECT 1');
    const redis = getRedis();
    await redis.ping();

    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    });
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
    });
  }
});

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

// WebSocket
setupWebSocket(httpServer);

// Graceful shutdown
let isShuttingDown = false;

async function gracefulShutdown(signal: string) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  logger.info(`Received ${signal}. Starting graceful shutdown...`);

  // Stop accepting new connections
  httpServer.close(async () => {
    logger.info('HTTP server closed');

    try {
      await closeDatabase();
      logger.info('Database connections closed');

      await closeRedis();
      logger.info('Redis connections closed');

      process.exit(0);
    } catch (error) {
      logger.error('Error during shutdown', { error });
      process.exit(1);
    }
  });

  // Force shutdown after 30 seconds
  setTimeout(() => {
    logger.error('Forced shutdown after timeout');
    process.exit(1);
  }, 30000);
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('Uncaught exception', { error: error.message, stack: error.stack });
  gracefulShutdown('uncaughtException');
});

process.on('unhandledRejection', (reason: any) => {
  logger.error('Unhandled rejection', { reason: reason?.message || reason });
});

// Start server
async function start() {
  try {
    await initDatabase();
    logger.info('Database initialized');

    // Test Redis connection
    const redis = getRedis();
    await redis.ping();
    logger.info('Redis connected');

    httpServer.listen(config.port, () => {
      logger.info(`Server running on port ${config.port}`, {
        env: config.env,
        nodeVersion: process.version,
      });
    });
  } catch (error: any) {
    logger.error('Failed to start server', { error: error.message });
    process.exit(1);
  }
}

start();

export default app;
