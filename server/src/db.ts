import { DatabaseSync } from 'node:sqlite';
import { firstDueMonth, splitInstallments } from '../../shared/finance.ts';
import { addMonths } from '../../shared/format.ts';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

/**
 * Banco SQLite embutido do Node (node:sqlite). Valores monetários em centavos
 * inteiros; datas como texto ISO (YYYY-MM-DD) e meses como YYYY-MM.
 * Migrações versionadas via PRAGMA user_version.
 */

type Migration = string | ((db: DatabaseSync) => void);

export const MIGRATIONS: Migration[] = [
  /* v1 */ `
  CREATE TABLE incomes (
    id            TEXT PRIMARY KEY,
    description   TEXT    NOT NULL,
    amount_cents  INTEGER NOT NULL CHECK (amount_cents > 0),
    category      TEXT    NOT NULL,
    date          TEXT    NOT NULL,
    is_recurring  INTEGER NOT NULL DEFAULT 0,
    end_month     TEXT,
    wallet        TEXT    NOT NULL DEFAULT 'main' CHECK (wallet IN ('main','va','vr')),
    created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE transactions (
    id             TEXT PRIMARY KEY,
    description    TEXT    NOT NULL,
    amount_cents   INTEGER NOT NULL CHECK (amount_cents > 0),
    type           TEXT    NOT NULL CHECK (type IN ('income','expense')),
    payment_method TEXT    NOT NULL CHECK (payment_method IN ('pix','cash','debit','credit','va','vr')),
    date           TEXT    NOT NULL,
    category       TEXT    NOT NULL,
    created_at     TEXT    NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX idx_transactions_date ON transactions(date);

  CREATE TABLE fixed_expenses (
    id           TEXT PRIMARY KEY,
    name         TEXT    NOT NULL,
    amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
    due_day      INTEGER NOT NULL CHECK (due_day BETWEEN 1 AND 31),
    category     TEXT    NOT NULL,
    auto_renew   INTEGER NOT NULL DEFAULT 1,
    start_month  TEXT    NOT NULL,
    end_month    TEXT,
    created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE fixed_payments (
    fixed_id TEXT NOT NULL REFERENCES fixed_expenses(id) ON DELETE CASCADE,
    month    TEXT NOT NULL,
    paid_at  TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (fixed_id, month)
  );

  CREATE TABLE cards (
    id             TEXT PRIMARY KEY,
    name           TEXT    NOT NULL,
    last4          TEXT    NOT NULL,
    brand          TEXT    NOT NULL CHECK (brand IN ('visa','mastercard','elo','amex')),
    color_gradient TEXT    NOT NULL,
    limit_cents    INTEGER NOT NULL CHECK (limit_cents > 0),
    closing_day    INTEGER NOT NULL CHECK (closing_day BETWEEN 1 AND 31),
    due_day        INTEGER NOT NULL CHECK (due_day BETWEEN 1 AND 31),
    created_at     TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE card_expenses (
    id                  TEXT PRIMARY KEY,
    card_id             TEXT    NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    description         TEXT    NOT NULL,
    amount_total_cents  INTEGER NOT NULL CHECK (amount_total_cents > 0),
    installments_count  INTEGER NOT NULL CHECK (installments_count BETWEEN 1 AND 48),
    current_installment INTEGER NOT NULL DEFAULT 1,
    purchase_date       TEXT    NOT NULL,
    category            TEXT    NOT NULL,
    created_at          TEXT    NOT NULL DEFAULT (datetime('now')),
    CHECK (current_installment BETWEEN 1 AND installments_count)
  );
  CREATE INDEX idx_card_expenses_card ON card_expenses(card_id);
  `,

  /* v2 — casal, CLT/PJ-NF, carteiras VA/VR, acerto mensal */
  (db) => {
    db.exec(`
      ALTER TABLE incomes ADD COLUMN kind TEXT NOT NULL DEFAULT 'OTHER' CHECK (kind IN ('CLT','PJ_NF','OTHER'));
      ALTER TABLE incomes ADD COLUMN owner TEXT NOT NULL DEFAULT 'USER' CHECK (owner IN ('USER','SPOUSE','JOINT'));
      ALTER TABLE incomes ADD COLUMN nf_number TEXT;
      ALTER TABLE incomes ADD COLUMN issue_date TEXT;
      UPDATE incomes SET kind = 'CLT' WHERE category = 'salary';

      ALTER TABLE transactions ADD COLUMN paid_by TEXT NOT NULL DEFAULT 'USER' CHECK (paid_by IN ('USER','SPOUSE'));
      ALTER TABLE transactions ADD COLUMN shared INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE fixed_expenses ADD COLUMN paid_by TEXT NOT NULL DEFAULT 'USER' CHECK (paid_by IN ('USER','SPOUSE'));
      ALTER TABLE fixed_expenses ADD COLUMN shared INTEGER NOT NULL DEFAULT 1;
      ALTER TABLE cards ADD COLUMN owner TEXT NOT NULL DEFAULT 'USER' CHECK (owner IN ('USER','SPOUSE'));
      ALTER TABLE card_expenses ADD COLUMN shared INTEGER NOT NULL DEFAULT 0;

      CREATE TABLE benefit_wallets (
        id             TEXT PRIMARY KEY,
        owner          TEXT    NOT NULL CHECK (owner IN ('USER','SPOUSE')),
        kind           TEXT    NOT NULL CHECK (kind IN ('VA','VR')),
        name           TEXT    NOT NULL,
        monthly_credit_cents INTEGER NOT NULL DEFAULT 0 CHECK (monthly_credit_cents >= 0),
        credit_day     INTEGER NOT NULL DEFAULT 1 CHECK (credit_day BETWEEN 1 AND 31),
        start_month    TEXT    NOT NULL,
        end_month      TEXT,
        created_at     TEXT    NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE benefit_transactions (
        id           TEXT PRIMARY KEY,
        wallet_id    TEXT    NOT NULL REFERENCES benefit_wallets(id) ON DELETE CASCADE,
        kind         TEXT    NOT NULL CHECK (kind IN ('credit','debit')),
        amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
        date         TEXT    NOT NULL,
        description  TEXT    NOT NULL,
        category     TEXT    NOT NULL,
        created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX idx_benefit_tx_wallet ON benefit_transactions(wallet_id, date);

      CREATE TABLE couple_settings (
        id                  INTEGER PRIMARY KEY CHECK (id = 1),
        user_name           TEXT    NOT NULL DEFAULT 'Kassia',
        spouse_name         TEXT    NOT NULL DEFAULT 'Micaela',
        user_share_percent  INTEGER NOT NULL DEFAULT 50 CHECK (user_share_percent BETWEEN 0 AND 100)
      );
      INSERT INTO couple_settings (id) VALUES (1);

      CREATE TABLE monthly_settlements (
        id           TEXT PRIMARY KEY,
        month        TEXT    NOT NULL UNIQUE,
        from_person  TEXT    NOT NULL CHECK (from_person IN ('USER','SPOUSE')),
        to_person    TEXT    NOT NULL CHECK (to_person IN ('USER','SPOUSE')),
        amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
        note         TEXT,
        settled_at   TEXT    NOT NULL DEFAULT (datetime('now'))
      );
    `);

    // VA/VR antigos (receitas com wallet e gastos com payment_method va/vr) → carteiras.
    type Row = Record<string, unknown>;
    const walletIds = new Map<string, string>();
    const ensureWallet = (kind: 'VA' | 'VR', startMonth: string) => {
      const existing = walletIds.get(kind);
      if (existing) return existing;
      const id = `wallet_${kind.toLowerCase()}`;
      db.prepare(
        `INSERT INTO benefit_wallets (id, owner, kind, name, start_month) VALUES (?, 'USER', ?, ?, ?)`,
      ).run(id, kind, kind === 'VA' ? 'Vale-alimentação' : 'Vale-refeição', startMonth);
      walletIds.set(kind, id);
      return id;
    };
    for (const r of db.prepare(`SELECT * FROM incomes WHERE wallet IN ('va','vr') ORDER BY date`).all() as Row[]) {
      const kind = r.wallet === 'va' ? 'VA' : 'VR';
      const date = String(r.date);
      const walletId = ensureWallet(kind, date.slice(0, 7));
      const wallet = db.prepare('SELECT monthly_credit_cents FROM benefit_wallets WHERE id = ?').get(walletId) as Row;
      if (r.is_recurring === 1 && wallet.monthly_credit_cents === 0) {
        db.prepare('UPDATE benefit_wallets SET monthly_credit_cents = ?, credit_day = ?, start_month = ?, end_month = ? WHERE id = ?')
          .run(r.amount_cents as number, Number(date.slice(8, 10)), date.slice(0, 7), (r.end_month as string | null) ?? null, walletId);
      } else {
        db.prepare(`INSERT INTO benefit_transactions (id, wallet_id, kind, amount_cents, date, description, category) VALUES (?, ?, 'credit', ?, ?, ?, 'benefits')`)
          .run(`bt_${String(r.id)}`, walletId, r.amount_cents as number, date, String(r.description));
      }
    }
    for (const r of db.prepare(`SELECT * FROM transactions WHERE payment_method IN ('va','vr')`).all() as Row[]) {
      const walletId = ensureWallet(r.payment_method === 'va' ? 'VA' : 'VR', String(r.date).slice(0, 7));
      db.prepare(`INSERT INTO benefit_transactions (id, wallet_id, kind, amount_cents, date, description, category) VALUES (?, ?, ?, ?, ?, ?, ?)`)
        .run(`bt_${String(r.id)}`, walletId, r.type === 'income' ? 'credit' : 'debit', r.amount_cents as number, String(r.date), String(r.description), String(r.category));
    }
    db.exec(`DELETE FROM incomes WHERE wallet IN ('va','vr'); DELETE FROM transactions WHERE payment_method IN ('va','vr');`);
  },

  /* v3 — folha de pagamento, parcelas gravadas por mês, datas do casal */
  (db) => {
    db.exec(`
      ALTER TABLE couple_settings ADD COLUMN dating_day INTEGER NOT NULL DEFAULT 16 CHECK (dating_day BETWEEN 1 AND 31);
      ALTER TABLE couple_settings ADD COLUMN wedding_day INTEGER NOT NULL DEFAULT 29 CHECK (wedding_day BETWEEN 1 AND 31);
      ALTER TABLE couple_settings ADD COLUMN wedding_month INTEGER NOT NULL DEFAULT 7 CHECK (wedding_month BETWEEN 1 AND 12);
      ALTER TABLE couple_settings ADD COLUMN wedding_year INTEGER;

      ALTER TABLE card_expenses ADD COLUMN first_due_month TEXT;

      CREATE TABLE card_installments (
        id           TEXT PRIMARY KEY,
        expense_id   TEXT    NOT NULL REFERENCES card_expenses(id) ON DELETE CASCADE,
        number       INTEGER NOT NULL CHECK (number >= 1),
        amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
        due_month    TEXT    NOT NULL,
        UNIQUE (expense_id, number)
      );
      CREATE INDEX idx_card_installments_month ON card_installments(due_month);

      CREATE TABLE payslips (
        id                 TEXT PRIMARY KEY,
        owner              TEXT    NOT NULL CHECK (owner IN ('USER','SPOUSE')),
        employer           TEXT    NOT NULL,
        role               TEXT    NOT NULL DEFAULT '',
        competence         TEXT    NOT NULL,
        payment_date       TEXT    NOT NULL,
        base_salary_cents  INTEGER NOT NULL DEFAULT 0,
        fgts_base_cents    INTEGER NOT NULL DEFAULT 0,
        fgts_month_cents   INTEGER NOT NULL DEFAULT 0,
        irrf_base_cents    INTEGER NOT NULL DEFAULT 0,
        project_forward    INTEGER NOT NULL DEFAULT 1,
        notes              TEXT,
        created_at         TEXT    NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX idx_payslips_payment ON payslips(payment_date);

      -- Rubricas do holerite (proventos e descontos), uma linha por código.
      CREATE TABLE payslip_items (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        payslip_id   TEXT    NOT NULL REFERENCES payslips(id) ON DELETE CASCADE,
        position     INTEGER NOT NULL,
        code         TEXT    NOT NULL,
        description  TEXT    NOT NULL,
        type         TEXT    NOT NULL CHECK (type IN ('earning','deduction')),
        amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
        quantity     REAL
      );
      CREATE INDEX idx_payslip_items_payslip ON payslip_items(payslip_id);

      -- Descontos discriminados de cada folha (visão de leitura).
      CREATE VIEW payslip_deductions AS
        SELECT payslip_id, code, description, amount_cents FROM payslip_items WHERE type = 'deduction';
    `);

    // Compras existentes: grava o mês da 1ª parcela e gera as parcelas.
    type Row = Record<string, unknown>;
    const rows = db.prepare(
      `SELECT e.*, c.closing_day, c.due_day FROM card_expenses e JOIN cards c ON c.id = e.card_id`,
    ).all() as Row[];
    for (const r of rows) {
      const first = firstDueMonth({ closingDay: r.closing_day as number, dueDay: r.due_day as number }, String(r.purchase_date));
      db.prepare('UPDATE card_expenses SET first_due_month = ? WHERE id = ?').run(first, String(r.id));
      const total = (r.amount_total_cents as number) / 100;
      const count = r.installments_count as number;
      const { base, first: firstAmount } = splitInstallments(total, count);
      for (let n = r.current_installment as number; n <= count; n += 1) {
        db.prepare('INSERT INTO card_installments (id, expense_id, number, amount_cents, due_month) VALUES (?, ?, ?, ?, ?)').run(
          `${String(r.id)}_p${n}`, String(r.id), n, Math.round((n === 1 ? firstAmount : base) * 100),
          addMonths(first, n - (r.current_installment as number)),
        );
      }
    }
  },

  /* v4 — acesso do app por e-mail e senha (as contas ficam no banco, a senha só como hash) */
  `
  CREATE TABLE users (
    id            TEXT PRIMARY KEY,
    email         TEXT    NOT NULL UNIQUE,
    name          TEXT    NOT NULL DEFAULT '',
    person        TEXT    NOT NULL CHECK (person IN ('USER','SPOUSE')),
    password_hash TEXT    NOT NULL,
    created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE sessions (
    id           TEXT PRIMARY KEY,
    user_id      TEXT    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
    last_seen_at TEXT    NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX idx_sessions_user ON sessions(user_id);
  `,
];

export function openDatabase(file: string): DatabaseSync {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON;');
  if (file !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
  migrate(db);
  return db;
}

export function migrate(db: DatabaseSync) {
  const row = db.prepare('PRAGMA user_version').get() as { user_version: number };
  for (let version = row.user_version; version < MIGRATIONS.length; version += 1) {
    db.exec('BEGIN');
    try {
      const migration = MIGRATIONS[version];
      if (typeof migration === 'string') db.exec(migration);
      else migration(db);
      db.exec(`PRAGMA user_version = ${version + 1}`);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
}

/** Executa `fn` numa transação (BEGIN/COMMIT, com ROLLBACK em erro). */
export function inTransaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
