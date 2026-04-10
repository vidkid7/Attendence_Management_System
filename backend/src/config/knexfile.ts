import type { Knex } from 'knex';
import { config } from './index';

const knexConfig: Record<string, Knex.Config> = {
  development: {
    client: 'pg',
    connection: {
      host: config.db.host,
      port: config.db.port,
      database: config.db.name,
      user: config.db.user,
      password: config.db.password,
    },
    pool: {
      min: config.db.poolMin,
      max: config.db.poolMax,
    },
    migrations: {
      directory: '../migrations',
      extension: 'ts',
    },
    seeds: {
      directory: '../seeds',
      extension: 'ts',
    },
  },
  production: {
    client: 'pg',
    connection: {
      host: config.db.host,
      port: config.db.port,
      database: config.db.name,
      user: config.db.user,
      password: config.db.password,
      ssl: config.db.ssl ? { rejectUnauthorized: false } : false,
    },
    pool: {
      min: config.db.poolMin,
      max: config.db.poolMax,
    },
    migrations: {
      directory: '../migrations',
      extension: 'js',
    },
  },
};

export default knexConfig[config.env] || knexConfig.development;
