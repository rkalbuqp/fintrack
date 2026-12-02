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

/**
 * Contas do app, criadas/atualizadas no primeiro boot a partir das variáveis.
 * A senha em texto puro existe só aqui (variável de ambiente); no banco fica o hash.
 * Trocar a senha na variável e reiniciar já invalida as sessões antigas.
 */
const ACCOUNTS = [
  { person: 'USER' as const, email: process.env.USER_EMAIL, password: process.env.USER_PASSWORD, name: process.env.USER_NAME },
  { person: 'SPOUSE' as const, email: process.env.SPOUSE_EMAIL, password: process.env.SPOUSE_PASSWORD, name: process.env.SPOUSE_NAME },
];

for (const account of ACCOUNTS) {
  if (!account.email || !account.password) continue;
  const user = repo.upsertUser({ email: account.email, password: account.password, person: account.person, name: account.name });
  console.log(`Conta do app: ${user.email} (${user.person})`);
}

if (repo.countUsers() === 0) {
  console.warn('⚠️  Nenhuma conta cadastrada: o app não consegue entrar. Defina USER_EMAIL e USER_PASSWORD (e SPOUSE_EMAIL/SPOUSE_PASSWORD).');
}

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
