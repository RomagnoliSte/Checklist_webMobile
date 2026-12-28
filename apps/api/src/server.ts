import os from 'node:os';
import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { createAppContainer, type AppContainer } from './container.js';
import { createV1Router } from './routes/v1.routes.js';
import { errorHandlerMiddleware } from './middleware/error-handler.middleware.js';
import { startRetentionWorker } from './workers/retention.worker.js';
import { pingMySql } from './database/pool.js';

function getLocalLanIps(): string[] {
  const nets = os.networkInterfaces();
  const ips: string[] = [];
  for (const entries of Object.values(nets)) {
    for (const net of entries ?? []) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

export function createApp(container: AppContainer = createAppContainer()) {
  const app = express();

  app.use(cors({ origin: env.corsOrigin }));
  app.use(express.json({ limit: '2mb' }));

  // Servir uploads locais (compartilhados entre Web e App Mobile)
  app.use('/uploads', express.static(env.localUploadDir));

  app.get('/health', async (_req, res) => {
    const dbConnected = env.dbDriver === 'mysql' ? await pingMySql() : true;
    res.status(dbConnected ? 200 : 503).json({
      status: dbConnected ? 'ok' : 'degraded',
      service: 'checklist-veicular-api',
      db_driver: env.dbDriver,
      db_connected: dbConnected,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/v1', createV1Router(container));
  app.use(errorHandlerMiddleware);

  return app;
}

async function bootstrap() {
  if (env.dbDriver === 'mysql') {
    const ok = await pingMySql();
    if (!ok) {
      console.error(
        `[Checklist API] Falha ao conectar no MySQL (${env.db.host}:${env.db.port}/${env.db.database}). Verifique apps/api/.env e execute "npm run db:migrate".`,
      );
      process.exit(1);
    }
    console.log(
      `[Checklist API] MySQL conectado em ${env.db.host}:${env.db.port}/${env.db.database}`,
    );
  } else if (env.dbDriver === 'file') {
    console.log(
      `[Checklist API] Persistência local ativa (DB_DRIVER=file) em: ${env.localDataFile}`,
    );
    console.log(
      '[Checklist API] Web e App Mobile compartilham estes dados; defina DB_DRIVER=mysql em apps/api/.env quando o MySQL estiver disponível.',
    );
  } else {
    console.log('[Checklist API] Rodando em modo volátil (DB_DRIVER=memory).');
  }

  const container = createAppContainer();
  const app = createApp(container);
  app.listen(env.port, env.host, () => {
    console.log(`[Checklist API] Local:   http://localhost:${env.port}`);
    for (const ip of getLocalLanIps()) {
      console.log(
        `[Checklist API] Rede:    http://${ip}:${env.port} (use em EXPO_PUBLIC_API_BASE_URL)`,
      );
    }
    startRetentionWorker(container.services.retention);
  });
}

void bootstrap();
