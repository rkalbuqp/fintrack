// Popula o banco com dados de exemplo do casal: `npm run seed` (ou `npm run seed -- --force` para sobrescrever).
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { openDatabase } from './db.ts';
import { createRepository } from './repository.ts';
import { buildSeedState } from '../../shared/seed.ts';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const DB_FILE = resolve(projectRoot, process.env.DATABASE_FILE ?? 'data/fintrack.db');
const force = process.argv.includes('--force');

const db = openDatabase(DB_FILE);
const repo = createRepository(db);
const current = repo.getState();
const hasData =
  current.incomes.length + current.transactions.length + current.fixedExpenses.length + current.cards.length + current.benefitWallets.length > 0;

if (hasData && !force) {
  console.error(`O banco ${DB_FILE} já tem dados. Use "npm run seed -- --force" para substituir tudo pelos dados de exemplo.`);
  process.exit(1);
}

const state = repo.importState(buildSeedState());
db.close();
console.log(
  `Seed aplicado em ${DB_FILE}: ${state.incomes.length} receitas, ${state.fixedExpenses.length} contas fixas, ` +
    `${state.cards.length} cartões, ${state.cardExpenses.length} compras, ${state.benefitWallets.length} carteiras VA/VR, ` +
    `${state.transactions.length + state.benefitTransactions.length} lançamentos.`,
);
