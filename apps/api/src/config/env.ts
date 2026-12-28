import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const apiRootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

// Carrega apps/api/.env (quando existir) antes de ler process.env
dotenv.config({ path: path.join(apiRootDir, '.env') });

export type DbDriver = 'mysql' | 'file' | 'memory';

const rawDriver = (process.env.DB_DRIVER ?? 'file').trim().toLowerCase();
const dbDriver: DbDriver =
  rawDriver === 'mysql' ? 'mysql' : rawDriver === 'memory' ? 'memory' : 'file';

export const env = {
  host: process.env.HOST ?? '0.0.0.0',
  port: Number(process.env.PORT ?? 3333),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  corsOrigin: process.env.CORS_ORIGIN ?? '*',
  publicWebBaseUrl: (process.env.PUBLIC_WEB_BASE_URL ?? 'http://localhost:5173').replace(/\/+$/, ''),
  dbDriver,
  localDataFile: path.resolve(apiRootDir, process.env.LOCAL_DATA_FILE ?? './data/checklist-db.json'),
  db: {
    host: process.env.DB_HOST ?? '127.0.0.1',
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER ?? 'root',
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_NAME ?? 'checklist_veicular',
    connectionLimit: Number(process.env.DB_POOL_LIMIT ?? 10),
  },
  storageDriver: process.env.STORAGE_DRIVER ?? 'local',
  localUploadDir: path.resolve(apiRootDir, process.env.LOCAL_UPLOAD_DIR ?? './uploads'),
  retentionCronSchedule: process.env.RETENTION_CRON_SCHEDULE ?? '0 3 * * *',
  retentionDays: Number(process.env.RETENTION_DAYS ?? 10),
  retentionEnabled: (process.env.RETENTION_ENABLED ?? 'true') === 'true',
} as const;
