import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { env } from '../config/env.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(currentDir, '../../database/migrations');

/**
 * Executa todas as migrations SQL em ordem alfabética (001, 002, 003...)
 * de forma idempotente, registrando histórico em `schema_migrations`.
 */
export async function runMigrations(): Promise<string[]> {
  const bootstrapConn = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    multipleStatements: true,
  });

  try {
    await bootstrapConn.query(
      `CREATE DATABASE IF NOT EXISTS \`${env.db.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`,
    );
  } finally {
    await bootstrapConn.end();
  }

  const conn = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    database: env.db.database,
    multipleStatements: true,
  });

  const executedNow: string[] = [];

  try {
    await conn.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        filename varchar(255) NOT NULL PRIMARY KEY,
        executed_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    const [rows] = await conn.query<mysql.RowDataPacket[]>(
      'SELECT filename FROM schema_migrations',
    );
    const alreadyExecuted = new Set(rows.map((r) => String(r.filename)));

    const files = (await fs.readdir(migrationsDir))
      .filter((f) => f.endsWith('.sql'))
      .sort();

    for (const file of files) {
      if (alreadyExecuted.has(file)) {
        continue;
      }

      const sql = await fs.readFile(path.join(migrationsDir, file), 'utf8');
      console.log(`[DB Migrate] Aplicando ${file}...`);
      await conn.query(sql);
      await conn.query('INSERT INTO schema_migrations (filename) VALUES (?)', [file]);
      executedNow.push(file);
    }

    return executedNow;
  } finally {
    await conn.end();
  }
}

if (process.argv[1]?.includes('migrate')) {
  runMigrations()
    .then((applied) => {
      if (applied.length === 0) {
        console.log('[DB Migrate] Banco já está atualizado (nenhuma migration pendente).');
      } else {
        console.log(`[DB Migrate] Concluído! Migrations aplicadas: ${applied.join(', ')}`);
      }
      process.exit(0);
    })
    .catch((err) => {
      console.error('[DB Migrate] Erro ao aplicar migrations:', err);
      process.exit(1);
    });
}

