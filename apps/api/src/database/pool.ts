import mysql, { type Pool } from 'mysql2/promise';
import { env } from '../config/env.js';

let poolInstance: Pool | null = null;

export function getMySqlPool(): Pool {
  if (!poolInstance) {
    poolInstance = mysql.createPool({
      host: env.db.host,
      port: env.db.port,
      user: env.db.user,
      password: env.db.password,
      database: env.db.database,
      waitForConnections: true,
      connectionLimit: env.db.connectionLimit,
      queueLimit: 0,
      charset: 'utf8mb4',
      timezone: 'Z',
      dateStrings: false,
    });
  }
  return poolInstance;
}

export async function pingMySql(): Promise<boolean> {
  try {
    const pool = getMySqlPool();
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}

export async function closeMySqlPool(): Promise<void> {
  if (poolInstance) {
    await poolInstance.end();
    poolInstance = null;
  }
}

