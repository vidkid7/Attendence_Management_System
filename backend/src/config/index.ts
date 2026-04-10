import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../../.env') });

function requireEnv(key: string, defaultValue?: string): string {
  const value = process.env[key] || defaultValue;
  if (!value) {
    console.error(`FATAL: Missing required environment variable: ${key}`);
    process.exit(1);
  }
  return value;
}

function optionalEnv(key: string, defaultValue: string): string {
  return process.env[key] || defaultValue;
}

function intEnv(key: string, defaultValue: number): number {
  const val = process.env[key];
  return val ? parseInt(val, 10) : defaultValue;
}

function boolEnv(key: string, defaultValue: boolean): boolean {
  const val = process.env[key];
  if (!val) return defaultValue;
  return val === 'true' || val === '1';
}

export const config = {
  env: optionalEnv('NODE_ENV', 'development'),
  port: intEnv('PORT', 3000),
  frontendUrl: optionalEnv('FRONTEND_URL', 'http://localhost:5173'),
  apiVersion: optionalEnv('API_VERSION', 'v1'),

  db: {
    host: requireEnv('DB_HOST', 'localhost'),
    port: intEnv('DB_PORT', 5432),
    name: requireEnv('DB_NAME', 'attendance_system'),
    user: requireEnv('DB_USER', 'postgres'),
    password: requireEnv('DB_PASSWORD', 'postgres_dev_password'),
    poolMin: intEnv('DB_POOL_MIN', 10),
    poolMax: intEnv('DB_POOL_MAX', 50),
    ssl: boolEnv('DB_SSL', false),
  },

  redis: {
    host: optionalEnv('REDIS_HOST', 'localhost'),
    port: intEnv('REDIS_PORT', 6379),
    password: process.env.REDIS_PASSWORD || undefined,
    db: intEnv('REDIS_DB', 0),
  },

  jwt: {
    secret: requireEnv('JWT_SECRET', 'dev_jwt_secret_key_min_32_characters_long'),
    accessExpiration: optionalEnv('JWT_ACCESS_EXPIRATION', '24h'),
    refreshExpiration: optionalEnv('JWT_REFRESH_EXPIRATION', '7d'),
  },

  session: {
    timeoutMinutes: intEnv('SESSION_TIMEOUT_MINUTES', 60),
    maxConcurrent: intEnv('MAX_CONCURRENT_SESSIONS', 5),
    platformAdminMaxSessions: intEnv('PLATFORM_ADMIN_MAX_SESSIONS', 10),
  },

  auth: {
    lockoutThreshold: intEnv('ACCOUNT_LOCKOUT_THRESHOLD', 5),
    lockoutWindowMinutes: intEnv('ACCOUNT_LOCKOUT_WINDOW_MINUTES', 15),
    lockoutDurationMinutes: intEnv('ACCOUNT_LOCKOUT_DURATION_MINUTES', 30),
  },

  passwordReset: {
    tokenExpirationMinutes: intEnv('PASSWORD_RESET_TOKEN_EXPIRATION_MINUTES', 15),
    rateLimit: intEnv('PASSWORD_RESET_RATE_LIMIT', 3),
  },

  attendance: {
    defaultLateThreshold: intEnv('DEFAULT_LATE_THRESHOLD_MINUTES', 15),
    defaultAbsentThreshold: intEnv('DEFAULT_ABSENT_THRESHOLD_MINUTES', 30),
    defaultCorrectionWindow: intEnv('DEFAULT_CORRECTION_WINDOW_HOURS', 24),
    duplicateScanWindow: intEnv('DUPLICATE_SCAN_WINDOW_MINUTES', 5),
  },

  device: {
    offlineThreshold: intEnv('DEVICE_OFFLINE_THRESHOLD_MINUTES', 10),
    timeSyncInterval: intEnv('DEVICE_TIME_SYNC_INTERVAL_HOURS', 6),
    timeDriftMax: intEnv('DEVICE_TIME_DRIFT_MAX_MINUTES', 5),
    offlineStorageCapacity: intEnv('DEVICE_OFFLINE_STORAGE_CAPACITY', 1000),
  },

  biometric: {
    encryptionKey: requireEnv('BIOMETRIC_ENCRYPTION_KEY', 'dev_aes_256_key_32_chars_long!!!'),
    encryptionAlgorithm: optionalEnv('BIOMETRIC_ENCRYPTION_ALGORITHM', 'aes-256-gcm'),
  },

  upload: {
    maxPhotoSize: intEnv('MAX_PROFILE_PHOTO_SIZE_MB', 2) * 1024 * 1024,
    allowedFormats: optionalEnv('ALLOWED_PHOTO_FORMATS', 'jpeg,png,webp').split(','),
  },

  report: {
    expirationDays: intEnv('REPORT_EXPIRATION_DAYS', 7),
    storagePath: optionalEnv('REPORT_STORAGE_PATH', './storage/reports'),
  },

  email: {
    host: optionalEnv('SMTP_HOST', 'smtp.example.com'),
    port: intEnv('SMTP_PORT', 587),
    secure: boolEnv('SMTP_SECURE', false),
    user: optionalEnv('SMTP_USER', ''),
    password: optionalEnv('SMTP_PASSWORD', ''),
    from: optionalEnv('SMTP_FROM', 'noreply@attendance-system.com'),
  },

  sms: {
    gatewayUrl: optionalEnv('SMS_GATEWAY_URL', ''),
    apiKey: optionalEnv('SMS_API_KEY', ''),
  },

  rateLimit: {
    windowMinutes: intEnv('RATE_LIMIT_WINDOW_MINUTES', 1),
    maxRequests: intEnv('RATE_LIMIT_MAX_REQUESTS', 100),
    blockDurationHours: intEnv('RATE_LIMIT_BLOCK_DURATION_HOURS', 1),
  },

  dataLifecycle: {
    archiveThresholdYears: intEnv('ARCHIVE_THRESHOLD_YEARS', 2),
    archiveRetentionYears: intEnv('ARCHIVE_RETENTION_YEARS', 7),
    auditLogRetentionYears: intEnv('AUDIT_LOG_RETENTION_YEARS', 3),
    jobHistoryRetentionDays: intEnv('JOB_HISTORY_RETENTION_DAYS', 30),
  },

  backup: {
    intervalHours: intEnv('BACKUP_INTERVAL_HOURS', 1),
    retentionDays: intEnv('BACKUP_RETENTION_DAYS', 30),
    storagePath: optionalEnv('BACKUP_STORAGE_PATH', './storage/backups'),
  },

  cache: {
    dashboardTtl: intEnv('DASHBOARD_CACHE_TTL_SECONDS', 60),
  },

  thresholds: {
    lowAttendanceStudent: intEnv('LOW_ATTENDANCE_STUDENT_THRESHOLD', 75),
    lowAttendanceClass: intEnv('LOW_ATTENDANCE_CLASS_THRESHOLD', 80),
    lowAttendanceSchool: intEnv('LOW_ATTENDANCE_SCHOOL_THRESHOLD', 85),
  },

  timezone: optionalEnv('TIMEZONE', 'Asia/Kathmandu'),

  logging: {
    level: optionalEnv('LOG_LEVEL', 'DEBUG'),
    maxSize: optionalEnv('LOG_MAX_SIZE', '10m'),
    maxFiles: optionalEnv('LOG_MAX_FILES', '30'),
  },

  monitoring: {
    prometheusPort: intEnv('PROMETHEUS_PORT', 9090),
  },
} as const;

// Validate critical config on import
function validateConfig() {
  const errors: string[] = [];

  if (config.db.poolMin > config.db.poolMax) {
    errors.push('DB_POOL_MIN cannot be greater than DB_POOL_MAX');
  }
  if (config.jwt.secret.length < 32) {
    errors.push('JWT_SECRET must be at least 32 characters');
  }
  if (config.attendance.defaultLateThreshold >= config.attendance.defaultAbsentThreshold) {
    errors.push('Late threshold must be less than absent threshold');
  }

  if (errors.length > 0) {
    errors.forEach((e) => console.error(`CONFIG ERROR: ${e}`));
    if (config.env === 'production') {
      process.exit(1);
    }
  }
}

validateConfig();
