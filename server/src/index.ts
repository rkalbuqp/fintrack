import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { openDatabase } from './db.ts';
import { createRepository } from './repository.ts';
import { createApp } from './app.ts';

const here = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(here, '../..');

const PORT = Number(process.env.PORT ?? 3333);
// Por padrão só aceita conexões desta máquina. Use HOST=0.0.0.0 (com API_TOKEN) para expor na rede.
const HOST = process.env.HOST ?? '127.0.0.1';
const DB_FILE = resolve(projectRoot, process.env.DATABASE_FILE ?? 'data/fintrack.db');
const API_TOKEN = process.env.API_TOKEN || undefined;
const CORS_ORIGINS = (process.env.CORS_ORIGIN ?? '').split(',').map((o) => o.trim()).filter(Boolean);

if (HOST !== '127.0.0.1' && HOST !== 'localhost' && !API_TOKEN) {
  console.warn('⚠️  Servidor exposto na rede sem API_TOKEN. Defina API_TOKEN para proteger seus dados.');
}

const db = openDatabase(DB_FILE);
const repo = createRepository(db);
const handler = createApp(repo, {
  apiToken: API_TOKEN,
  corsOrigins: CORS_ORIGINS,
  staticDir: resolve(projectRoot, process.env.STATIC_DIR ?? 'web/dist'),
  info: { databaseFile: DB_FILE, startedAt: new Date().toISOString() },
});

const server = createServer((req, res) => {
  void handler(req, res);
});

server.listen(PORT, HOST, () => {
  console.log(`Fintrack API em http://${HOST}:${PORT}  ·  banco: ${DB_FILE}`);
});

const shutdown = () => {
  server.close(() => {
    db.close();
    process.exit(0);
  });
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
