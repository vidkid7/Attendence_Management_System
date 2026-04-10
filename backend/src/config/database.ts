import knex, { Knex } from 'knex';
import knexConfig from './knexfile';
import { logger } from '../utils/logger';

let db: Knex;

export function getDb(): Knex {
  if (!db) {
    db = knex(knexConfig);
    logger.info('Database connection pool initialized');
  }
  return db;
}

export async function setTenantSchema(connection: Knex, schemaName: string): Promise<void> {
  await connection.raw(`SET search_path TO ??`, [schemaName]);
}

export async function createTenantSchema(schemaName: string): Promise<void> {
  const database = getDb();
  await database.raw(`CREATE SCHEMA IF NOT EXISTS ??`, [schemaName]);
  logger.info(`Tenant schema created: ${schemaName}`);
}

export async function checkDatabaseConnection(): Promise<boolean> {
  try {
    const database = getDb();
    await database.raw('SELECT 1');
    return true;
  } catch (error) {
    logger.error('Database connection check failed', { error });
    return false;
  }
}

export async function destroyConnection(): Promise<void> {
  if (db) {
    await db.destroy();
    logger.info('Database connection pool destroyed');
  }
}

export async function initDatabase(): Promise<void> {
  const database = getDb();
  const isConnected = await checkDatabaseConnection();
  if (!isConnected) {
    throw new Error('Failed to connect to database');
  }
  logger.info('Database initialized successfully');
}

export async function closeDatabase(): Promise<void> {
  await destroyConnection();
}
