import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import { config } from '../config';

const SENSITIVE_FIELDS = ['password', 'token', 'biometricData', 'biometricTemplate', 'secret', 'mfaSecret', 'accessToken', 'refreshToken', 'encryptedTemplate'];

function redactSensitiveData(info: winston.Logform.TransformableInfo): winston.Logform.TransformableInfo {
  const sanitized = { ...info };
  for (const key of Object.keys(sanitized)) {
    if (SENSITIVE_FIELDS.some((f) => key.toLowerCase().includes(f.toLowerCase()))) {
      sanitized[key] = '[REDACTED]';
    }
    if (typeof sanitized[key] === 'object' && sanitized[key] !== null) {
      for (const subKey of Object.keys(sanitized[key])) {
        if (SENSITIVE_FIELDS.some((f) => subKey.toLowerCase().includes(f.toLowerCase()))) {
          sanitized[key][subKey] = '[REDACTED]';
        }
      }
    }
  }
  return sanitized;
}

const sensitiveRedaction = winston.format((info) => {
  return redactSensitiveData(info);
});

const logFormat = winston.format.combine(
  sensitiveRedaction(),
  winston.format.timestamp({ format: 'YYYY-MM-DDTHH:mm:ss.SSSZ' }),
  winston.format.errors({ stack: true }),
  winston.format.json(),
);

const transports: winston.transport[] = [
  new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.simple(),
    ),
  }),
];

if (config.env !== 'test') {
  transports.push(
    new DailyRotateFile({
      filename: 'logs/app-%DATE%.log',
      datePattern: 'YYYY-MM-DD',
      maxSize: config.logging.maxSize,
      maxFiles: config.logging.maxFiles,
      format: logFormat,
    }),
    new DailyRotateFile({
      filename: 'logs/error-%DATE%.log',
      datePattern: 'YYYY-MM-DD',
      level: 'error',
      maxSize: config.logging.maxSize,
      maxFiles: config.logging.maxFiles,
      format: logFormat,
    }),
  );
}

export const logger = winston.createLogger({
  level: config.logging.level.toLowerCase(),
  format: logFormat,
  transports,
  exitOnError: false,
});

export function createRequestLogger() {
  return (req: any, res: any, next: any) => {
    const start = Date.now();
    res.on('finish', () => {
      const duration = Date.now() - start;
      logger.info('HTTP Request', {
        method: req.method,
        url: req.originalUrl,
        status: res.statusCode,
        duration: `${duration}ms`,
        userId: req.user?.id || 'anonymous',
        ip: req.ip,
        userAgent: req.get('user-agent'),
      });
    });
    next();
  };
}
