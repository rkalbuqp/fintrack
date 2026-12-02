import type { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { addMonths, compareMonth, monthKeyOf } from '../../shared/format.ts';
import { firstDueMonth as computeFirstDueMonth, generateInstallments, splitInstallments } from '../../shared/finance.ts';
import type {
  BenefitTransaction,
  BenefitTransactionInput,
  BenefitWallet,
  BenefitWalletInput,
  CardExpenseInput,
  CardExpenseRecord,
  CardInstallment,
  Payslip,
  PayslipInput,
  PayslipItem,
  CategoryId,
  CoupleSettings,
  CreditCardInput,
  CreditCardRecord,
  FinanceState,
  FixedExpenseInput,
  FixedExpenseRecord,
  IncomeInput,
  IncomeRecord,
  MonthKey,
  MonthlySettlement,
  RemovalResult,
  SettlementInput,
  Transaction,
  TransactionInput,
} from '../../shared/types.ts';
import { inTransaction } from './db.ts';
import { hashPassword, newSessionToken, verifyPassword } from './auth.ts';

const toCents = (reais: number) => Math.round(reais * 100);
const toReais = (cents: number) => cents / 100;
const newId = (prefix: string) => `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
const bool = (v: boolean) => (v ? 1 : 0);

type Row = Record<string, unknown>;

export class NotFoundError extends Error {
  constructor(entity: string) {
    super(`${entity} não encontrado(a)`);
  }
}

/** Conta usada para entrar no app (a senha fica no banco só como hash). */
export interface AuthUser {
  id: string;
  email: string;
  name: string;
  person: 'USER' | 'SPOUSE';
}

/* ------------------------------------------------------------------ */
/* Mapeadores linha → registro                                          */
/* ------------------------------------------------------------------ */

const mapIncome = (r: Row): IncomeRecord => ({
  id: r.id as string,
  description: r.description as string,
  amount: toReais(r.amount_cents as number),
  kind: r.kind as IncomeRecord['kind'],
  owner: r.owner as IncomeRecord['owner'],
  category: r.category as CategoryId,
  date: r.date as string,
  isRecurring: r.is_recurring === 1,
  endMonth: (r.end_month as MonthKey | null) ?? null,
  nfNumber: (r.nf_number as string | null) ?? null,
  issueDate: (r.issue_date as string | null) ?? null,
});

const mapTransaction = (r: Row): Transaction => ({
  id: r.id as string,
  description: r.description as string,
  amount: toReais(r.amount_cents as number),
  type: r.type as Transaction['type'],
  paymentMethod: r.payment_method as Transaction['paymentMethod'],
  date: r.date as string,
  category: r.category as CategoryId,
  paidBy: r.paid_by as Transaction['paidBy'],
  shared: r.shared === 1,
});

const mapFixed = (r: Row, paidMonths: MonthKey[]): FixedExpenseRecord => ({
  id: r.id as string,
  name: r.name as string,
  amount: toReais(r.amount_cents as number),
  dueDay: r.due_day as number,
  category: r.category as CategoryId,
  autoRenew: r.auto_renew === 1,
  paidBy: r.paid_by as FixedExpenseRecord['paidBy'],
  shared: r.shared === 1,
  startMonth: r.start_month as MonthKey,
  endMonth: (r.end_month as MonthKey | null) ?? null,
  paidMonths,
});

const mapCard = (r: Row): CreditCardRecord => ({
  id: r.id as string,
  name: r.name as string,
  last4Digits: r.last4 as string,
  brand: r.brand as CreditCardRecord['brand'],
  colorGradient: r.color_gradient as string,
  limitTotal: toReais(r.limit_cents as number),
  closingDay: r.closing_day as number,
  dueDay: r.due_day as number,
  owner: r.owner as CreditCardRecord['owner'],
});

const mapCardExpense = (r: Row): CardExpenseRecord => {
  const amountTotal = toReais(r.amount_total_cents as number);
  const installmentsCount = r.installments_count as number;
  return {
    id: r.id as string,
    cardId: r.card_id as string,
    description: r.description as string,
    amountTotal,
    installmentsCount,
    currentInstallment: r.current_installment as number,
    installmentValue: splitInstallments(amountTotal, installmentsCount).base,
    purchaseDate: r.purchase_date as string,
    category: r.category as CategoryId,
    shared: r.shared === 1,
    firstDueMonth: r.first_due_month as MonthKey,
  };
};

const mapInstallment = (r: Row): CardInstallment => ({
  id: r.id as string,
  expenseId: r.expense_id as string,
  number: r.number as number,
  amount: toReais(r.amount_cents as number),
  dueMonth: r.due_month as MonthKey,
});

const mapPayslip = (r: Row, items: PayslipItem[]): Payslip => ({
  id: r.id as string,
  owner: r.owner as Payslip['owner'],
  employer: r.employer as string,
  role: r.role as string,
  competence: r.competence as MonthKey,
  paymentDate: r.payment_date as string,
  baseSalary: toReais(r.base_salary_cents as number),
  fgtsBase: toReais(r.fgts_base_cents as number),
  fgtsMonth: toReais(r.fgts_month_cents as number),
  irrfBase: toReais(r.irrf_base_cents as number),
  projectForward: r.project_forward === 1,
  notes: (r.notes as string | null) ?? null,
  items,
});

const mapPayslipItem = (r: Row): PayslipItem => ({
  code: r.code as string,
  description: r.description as string,
  type: r.type as PayslipItem['type'],
  amount: toReais(r.amount_cents as number),
  quantity: (r.quantity as number | null) ?? null,
});

const mapWallet = (r: Row): BenefitWallet => ({
  id: r.id as string,
  owner: r.owner as BenefitWallet['owner'],
  kind: r.kind as BenefitWallet['kind'],
  name: r.name as string,
  monthlyCredit: toReais(r.monthly_credit_cents as number),
  creditDay: r.credit_day as number,
  startMonth: r.start_month as MonthKey,
  endMonth: (r.end_month as MonthKey | null) ?? null,
});

const mapBenefitTx = (r: Row): BenefitTransaction => ({
  id: r.id as string,
  walletId: r.wallet_id as string,
  kind: r.kind as BenefitTransaction['kind'],
  amount: toReais(r.amount_cents as number),
  date: r.date as string,
  description: r.description as string,
  category: r.category as CategoryId,
});

const mapSettlement = (r: Row): MonthlySettlement => ({
  id: r.id as string,
  month: r.month as MonthKey,
  fromPerson: r.from_person as MonthlySettlement['fromPerson'],
  toPerson: r.to_person as MonthlySettlement['toPerson'],
  amount: toReais(r.amount_cents as number),
  note: (r.note as string | null) ?? null,
  settledAt: r.settled_at as string,
});

const TABLES = [
  'payslip_items',
  'payslips',
  'card_installments',
  'monthly_settlements',
  'benefit_transactions',
  'benefit_wallets',
  'fixed_payments',
  'fixed_expenses',
  'card_expenses',
  'cards',
  'transactions',
  'incomes',
];

/* ------------------------------------------------------------------ */
/* Repositório                                                          */
/* ------------------------------------------------------------------ */

export function createRepository(db: DatabaseSync) {
  const one = (sql: string, ...params: unknown[]) => db.prepare(sql).get(...(params as never[])) as Row | undefined;
  const all = (sql: string, ...params: unknown[]) => db.prepare(sql).all(...(params as never[])) as Row[];
  const run = (sql: string, ...params: unknown[]) => db.prepare(sql).run(...(params as never[]));

  const getter =
    <T>(table: string, entity: string, map: (r: Row) => T) =>
    (id: string): T => {
      const row = one(`SELECT * FROM ${table} WHERE id = ?`, id);
      if (!row) throw new NotFoundError(entity);
      return map(row);
    };

  const getIncome = getter('incomes', 'Receita', mapIncome);
  const getTransaction = getter('transactions', 'Lançamento', mapTransaction);
  const getCard = getter('cards', 'Cartão', mapCard);
  const getCardExpense = getter('card_expenses', 'Compra', mapCardExpense);
  const getWallet = getter('benefit_wallets', 'Carteira', mapWallet);
  const getBenefitTx = getter('benefit_transactions', 'Lançamento do benefício', mapBenefitTx);
  function getFixed(id: string): FixedExpenseRecord {
    const row = one('SELECT * FROM fixed_expenses WHERE id = ?', id);
    if (!row) throw new NotFoundError('Conta fixa');
    return mapFixed(row, all('SELECT month FROM fixed_payments WHERE fixed_id = ? ORDER BY month', id).map((p) => p.month as MonthKey));
  }

  function getSettings(): CoupleSettings {
    const r = one('SELECT * FROM couple_settings WHERE id = 1') as Row;
    return {
      userName: r.user_name as string,
      spouseName: r.spouse_name as string,
      userSharePercent: r.user_share_percent as number,
      datingDay: r.dating_day as number,
      weddingDay: r.wedding_day as number,
      weddingMonth: r.wedding_month as number,
      weddingYear: (r.wedding_year as number | null) ?? null,
    };
  }

  function getPayslip(id: string): Payslip {
    const row = one('SELECT * FROM payslips WHERE id = ?', id);
    if (!row) throw new NotFoundError('Holerite');
    return mapPayslip(row, all('SELECT * FROM payslip_items WHERE payslip_id = ? ORDER BY position', id).map(mapPayslipItem));
  }

  function listPayslips(): Payslip[] {
    const items = new Map<string, PayslipItem[]>();
    for (const r of all('SELECT * FROM payslip_items ORDER BY payslip_id, position')) {
      items.set(r.payslip_id as string, [...(items.get(r.payslip_id as string) ?? []), mapPayslipItem(r)]);
    }
    return all('SELECT * FROM payslips ORDER BY payment_date').map((r) => mapPayslip(r, items.get(r.id as string) ?? []));
  }

  function listInstallments(expenseId?: string): CardInstallment[] {
    return (expenseId
      ? all('SELECT * FROM card_installments WHERE expense_id = ? ORDER BY number', expenseId)
      : all('SELECT * FROM card_installments ORDER BY due_month, expense_id, number')
    ).map(mapInstallment);
  }

  function getState(): FinanceState {
    const payments = new Map<string, MonthKey[]>();
    for (const p of all('SELECT fixed_id, month FROM fixed_payments ORDER BY month')) {
      payments.set(p.fixed_id as string, [...(payments.get(p.fixed_id as string) ?? []), p.month as MonthKey]);
    }
    return {
      version: 4,
      settings: getSettings(),
      incomes: all('SELECT * FROM incomes ORDER BY date, created_at').map(mapIncome),
      transactions: all('SELECT * FROM transactions ORDER BY date, created_at').map(mapTransaction),
      fixedExpenses: all('SELECT * FROM fixed_expenses ORDER BY due_day, name').map((r) => mapFixed(r, payments.get(r.id as string) ?? [])),
      cards: all('SELECT * FROM cards ORDER BY created_at').map(mapCard),
      cardExpenses: all('SELECT * FROM card_expenses ORDER BY purchase_date, created_at').map(mapCardExpense),
      benefitWallets: all('SELECT * FROM benefit_wallets ORDER BY owner, kind, created_at').map(mapWallet),
      benefitTransactions: all('SELECT * FROM benefit_transactions ORDER BY date, created_at').map(mapBenefitTx),
      settlements: all('SELECT * FROM monthly_settlements ORDER BY month').map(mapSettlement),
      cardInstallments: listInstallments(),
      payslips: listPayslips(),
    };
  }

  /* ---------- configurações ---------- */

  function updateSettings(input: CoupleSettings): CoupleSettings {
    run(
      `UPDATE couple_settings SET user_name = ?, spouse_name = ?, user_share_percent = ?, dating_day = ?, wedding_day = ?,
         wedding_month = ?, wedding_year = ? WHERE id = 1`,
      input.userName, input.spouseName, input.userSharePercent, input.datingDay, input.weddingDay, input.weddingMonth, input.weddingYear ?? null,
    );
    return getSettings();
  }

  /* ---------- contas de acesso do app ---------- */

  const mapUser = (r: Row): AuthUser => ({
    id: r.id as string,
    email: r.email as string,
    name: r.name as string,
    person: r.person as AuthUser['person'],
  });

  const userById = (id: string) => mapUser(one('SELECT * FROM users WHERE id = ?', id) as Row);

  /**
   * Cria ou atualiza a conta a partir das variáveis do servidor. Trocar a senha
   * na variável e reiniciar derruba as sessões antigas daquele usuário.
   */
  function upsertUser(input: { email: string; password: string; person: AuthUser['person']; name?: string }): AuthUser {
    const email = input.email.trim().toLowerCase();
    const name = input.name?.trim() ?? '';
    const existing = one('SELECT * FROM users WHERE email = ?', email);
    if (!existing) {
      const id = newId('user');
      run(
        'INSERT INTO users (id, email, name, person, password_hash) VALUES (?, ?, ?, ?, ?)',
        id, email, name, input.person, hashPassword(input.password),
      );
      return userById(id);
    }
    const id = existing.id as string;
    if (!verifyPassword(input.password, existing.password_hash as string)) {
      run('UPDATE users SET password_hash = ? WHERE id = ?', hashPassword(input.password), id);
      run('DELETE FROM sessions WHERE user_id = ?', id);
    }
    if (name && name !== existing.name) run('UPDATE users SET name = ? WHERE id = ?', name, id);
    if (input.person !== existing.person) run('UPDATE users SET person = ? WHERE id = ?', input.person, id);
    return userById(id);
  }

  function countUsers(): number {
    return (one('SELECT COUNT(*) AS n FROM users') as Row).n as number;
  }

  /** Confere e-mail e senha; null quando não conferem. */
  function loginUser(email: string, password: string): AuthUser | null {
    const row = one('SELECT * FROM users WHERE email = ?', email.trim().toLowerCase());
    if (!row || !verifyPassword(password, row.password_hash as string)) return null;
    return mapUser(row);
  }

  function createSession(userId: string): string {
    const token = newSessionToken();
    run('INSERT INTO sessions (id, user_id) VALUES (?, ?)', token, userId);
    return token;
  }

  /** Conta dona da sessão (null quando o token não vale mais). */
  function sessionUser(token: string): AuthUser | null {
    if (!token) return null;
    const row = one('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ?', token);
    if (!row) return null;
    run(`UPDATE sessions SET last_seen_at = datetime('now') WHERE id = ?`, token);
    return mapUser(row);
  }

  function removeSession(token: string) {
    run('DELETE FROM sessions WHERE id = ?', token);
  }

  /* ---------- folha de pagamento ---------- */

  function writePayslip(id: string, input: PayslipInput, isNew: boolean): Payslip {
    if (!isNew) getPayslip(id);
    return inTransaction(db, () => {
      const values = [
        input.owner, input.employer, input.role, input.competence, input.paymentDate, toCents(input.baseSalary),
        toCents(input.fgtsBase), toCents(input.fgtsMonth), toCents(input.irrfBase), bool(input.projectForward), input.notes ?? null,
      ];
      if (isNew) {
        run(
          `INSERT INTO payslips (owner, employer, role, competence, payment_date, base_salary_cents, fgts_base_cents, fgts_month_cents,
             irrf_base_cents, project_forward, notes, id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          ...values, id,
        );
      } else {
        run(
          `UPDATE payslips SET owner = ?, employer = ?, role = ?, competence = ?, payment_date = ?, base_salary_cents = ?, fgts_base_cents = ?,
             fgts_month_cents = ?, irrf_base_cents = ?, project_forward = ?, notes = ? WHERE id = ?`,
          ...values, id,
        );
        run('DELETE FROM payslip_items WHERE payslip_id = ?', id);
      }
      input.items.forEach((item, position) =>
        run(
          `INSERT INTO payslip_items (payslip_id, position, code, description, type, amount_cents, quantity) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          id, position, item.code, item.description, item.type, toCents(item.amount), item.quantity ?? null,
        ),
      );
      return getPayslip(id);
    });
  }

  /* ---------- receitas ---------- */

  function writeIncome(id: string, input: IncomeInput, isNew: boolean) {
    const values = [
      input.description, toCents(input.amount), input.kind, input.owner, input.category, input.date,
      bool(input.isRecurring), input.nfNumber ?? null, input.issueDate ?? null,
    ];
    if (isNew) {
      run(
        `INSERT INTO incomes (description, amount_cents, kind, owner, category, date, is_recurring, nf_number, issue_date, id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ...values, id,
      );
    } else {
      run(
        `UPDATE incomes SET description = ?, amount_cents = ?, kind = ?, owner = ?, category = ?, date = ?, is_recurring = ?,
           nf_number = ?, issue_date = ?, end_month = CASE WHEN is_recurring = 1 AND ? = 1 THEN end_month ELSE NULL END
         WHERE id = ?`,
        ...values, bool(input.isRecurring), id,
      );
    }
    return getIncome(id);
  }

  function removeIncome(id: string, fromMonth: MonthKey | null): RemovalResult<IncomeRecord> {
    const income = getIncome(id);
    if (income.isRecurring && fromMonth && compareMonth(fromMonth, monthKeyOf(income.date)) > 0) {
      run('UPDATE incomes SET end_month = ? WHERE id = ?', addMonths(fromMonth, -1), id);
      return { removed: false, item: getIncome(id) };
    }
    run('DELETE FROM incomes WHERE id = ?', id);
    return { removed: true, id };
  }

  /* ---------- lançamentos avulsos ---------- */

  function writeTransaction(id: string, input: TransactionInput, isNew: boolean) {
    const values = [input.description, toCents(input.amount), input.type, input.paymentMethod, input.date, input.category, input.paidBy, bool(input.shared)];
    if (isNew) {
      run(
        `INSERT INTO transactions (description, amount_cents, type, payment_method, date, category, paid_by, shared, id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ...values, id,
      );
    } else {
      getTransaction(id);
      run(
        `UPDATE transactions SET description = ?, amount_cents = ?, type = ?, payment_method = ?, date = ?, category = ?, paid_by = ?, shared = ?
         WHERE id = ?`,
        ...values, id,
      );
    }
    return getTransaction(id);
  }

  /* ---------- contas fixas ---------- */

  function writeFixed(id: string, input: FixedExpenseInput, isNew: boolean) {
    const values = [input.name, toCents(input.amount), input.dueDay, input.category, bool(input.autoRenew), input.paidBy, bool(input.shared), input.startMonth];
    return inTransaction(db, () => {
      if (isNew) {
        run(
          `INSERT INTO fixed_expenses (name, amount_cents, due_day, category, auto_renew, paid_by, shared, start_month, id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          ...values, id,
        );
        if (input.paidThisMonth) run('INSERT INTO fixed_payments (fixed_id, month) VALUES (?, ?)', id, input.startMonth);
      } else {
        getFixed(id);
        run(
          `UPDATE fixed_expenses SET name = ?, amount_cents = ?, due_day = ?, category = ?, auto_renew = ?, paid_by = ?, shared = ?, start_month = ?
           WHERE id = ?`,
          ...values, id,
        );
      }
      return getFixed(id);
    });
  }

  function setFixedPaid(id: string, month: MonthKey, paid: boolean): FixedExpenseRecord {
    getFixed(id);
    if (paid) run('INSERT OR IGNORE INTO fixed_payments (fixed_id, month) VALUES (?, ?)', id, month);
    else run('DELETE FROM fixed_payments WHERE fixed_id = ? AND month = ?', id, month);
    return getFixed(id);
  }

  function removeFixed(id: string, fromMonth: MonthKey | null): RemovalResult<FixedExpenseRecord> {
    const fixed = getFixed(id);
    if (fixed.autoRenew && fromMonth && compareMonth(fromMonth, fixed.startMonth) > 0) {
      const endMonth = addMonths(fromMonth, -1);
      inTransaction(db, () => {
        run('UPDATE fixed_expenses SET end_month = ? WHERE id = ?', endMonth, id);
        run('DELETE FROM fixed_payments WHERE fixed_id = ? AND month > ?', id, endMonth);
      });
      return { removed: false, item: getFixed(id) };
    }
    run('DELETE FROM fixed_expenses WHERE id = ?', id);
    return { removed: true, id };
  }

  /* ---------- cartões ---------- */

  function writeCard(id: string, input: CreditCardInput, isNew: boolean) {
    const values = [input.name, input.last4Digits, input.brand, input.colorGradient, toCents(input.limitTotal), input.closingDay, input.dueDay, input.owner];
    if (isNew) {
      run(
        `INSERT INTO cards (name, last4, brand, color_gradient, limit_cents, closing_day, due_day, owner, id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ...values, id,
      );
    } else {
      getCard(id);
      run(
        `UPDATE cards SET name = ?, last4 = ?, brand = ?, color_gradient = ?, limit_cents = ?, closing_day = ?, due_day = ?, owner = ?
         WHERE id = ?`,
        ...values, id,
      );
    }
    return getCard(id);
  }

  /** Grava a compra e (re)gera as parcelas nos meses de fatura seguintes. */
  function writeCardExpense(id: string, input: CardExpenseInput, isNew: boolean) {
    const card = getCard(input.cardId);
    if (!isNew) getCardExpense(id);
    const first = input.firstDueMonth ?? computeFirstDueMonth(card, input.purchaseDate);
    const values = [
      input.cardId, input.description, toCents(input.amountTotal), input.installmentsCount, input.currentInstallment,
      input.purchaseDate, input.category, bool(input.shared), first,
    ];
    return inTransaction(db, () => {
      if (isNew) {
        run(
          `INSERT INTO card_expenses (card_id, description, amount_total_cents, installments_count, current_installment, purchase_date, category, shared, first_due_month, id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          ...values, id,
        );
      } else {
        run(
          `UPDATE card_expenses SET card_id = ?, description = ?, amount_total_cents = ?, installments_count = ?, current_installment = ?,
             purchase_date = ?, category = ?, shared = ?, first_due_month = ?
           WHERE id = ?`,
          ...values, id,
        );
        run('DELETE FROM card_installments WHERE expense_id = ?', id);
      }
      const expense = getCardExpense(id);
      for (const inst of generateInstallments(expense, (n) => `${id}_p${n}`)) {
        run('INSERT INTO card_installments (id, expense_id, number, amount_cents, due_month) VALUES (?, ?, ?, ?, ?)', inst.id, id, inst.number, toCents(inst.amount), inst.dueMonth);
      }
      return { expense, installments: listInstallments(id) };
    });
  }

  function getInstallment(id: string): CardInstallment {
    const row = one('SELECT * FROM card_installments WHERE id = ?', id);
    if (!row) throw new NotFoundError('Parcela');
    return mapInstallment(row);
  }

  function updateInstallment(id: string, amount: number): CardInstallment {
    getInstallment(id);
    run('UPDATE card_installments SET amount_cents = ? WHERE id = ?', toCents(amount), id);
    return getInstallment(id);
  }

  /** Exclui uma parcela; se era a última da série, exclui a compra. */
  function removeInstallment(id: string): RemovalResult<CardInstallment> & { expenseRemoved: boolean } {
    const inst = getInstallment(id);
    run('DELETE FROM card_installments WHERE id = ?', id);
    const left = (one('SELECT COUNT(*) AS n FROM card_installments WHERE expense_id = ?', inst.expenseId) as Row).n as number;
    if (left === 0) run('DELETE FROM card_expenses WHERE id = ?', inst.expenseId);
    return { removed: true, id, expenseRemoved: left === 0 };
  }

  /* ---------- VA / VR ---------- */

  function writeWallet(id: string, input: BenefitWalletInput, isNew: boolean) {
    const values = [input.owner, input.kind, input.name, toCents(input.monthlyCredit), input.creditDay, input.startMonth];
    if (isNew) {
      run(
        `INSERT INTO benefit_wallets (owner, kind, name, monthly_credit_cents, credit_day, start_month, id) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        ...values, id,
      );
    } else {
      getWallet(id);
      run(
        `UPDATE benefit_wallets SET owner = ?, kind = ?, name = ?, monthly_credit_cents = ?, credit_day = ?, start_month = ? WHERE id = ?`,
        ...values, id,
      );
    }
    return getWallet(id);
  }

  /** Carteira com histórico: encerra a partir de fromMonth (mantém lançamentos); sem histórico: apaga. */
  function removeWallet(id: string, fromMonth: MonthKey | null): RemovalResult<BenefitWallet> {
    const wallet = getWallet(id);
    const hasHistory = one('SELECT 1 AS x FROM benefit_transactions WHERE wallet_id = ? LIMIT 1', id) !== undefined;
    if (fromMonth && compareMonth(fromMonth, wallet.startMonth) > 0 && (wallet.monthlyCredit > 0 || hasHistory)) {
      run('UPDATE benefit_wallets SET end_month = ? WHERE id = ?', addMonths(fromMonth, -1), id);
      return { removed: false, item: getWallet(id) };
    }
    run('DELETE FROM benefit_wallets WHERE id = ?', id);
    return { removed: true, id };
  }

  function writeBenefitTx(id: string, input: BenefitTransactionInput, isNew: boolean) {
    getWallet(input.walletId);
    const values = [input.walletId, input.kind, toCents(input.amount), input.date, input.description, input.category];
    if (isNew) {
      run(
        `INSERT INTO benefit_transactions (wallet_id, kind, amount_cents, date, description, category, id) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        ...values, id,
      );
    } else {
      getBenefitTx(id);
      run(
        `UPDATE benefit_transactions SET wallet_id = ?, kind = ?, amount_cents = ?, date = ?, description = ?, category = ? WHERE id = ?`,
        ...values, id,
      );
    }
    return getBenefitTx(id);
  }

  /* ---------- acerto ---------- */

  /** Registra (ou substitui) o Pix de acerto de um mês. */
  function recordSettlement(input: SettlementInput, id = newId('st')): MonthlySettlement {
    run('DELETE FROM monthly_settlements WHERE month = ?', input.month);
    run(
      `INSERT INTO monthly_settlements (id, month, from_person, to_person, amount_cents, note) VALUES (?, ?, ?, ?, ?, ?)`,
      id, input.month, input.fromPerson, input.toPerson, toCents(input.amount), input.note ?? null,
    );
    return mapSettlement(one('SELECT * FROM monthly_settlements WHERE id = ?', id) as Row);
  }

  function removeSettlement(month: MonthKey): RemovalResult<MonthlySettlement> {
    const row = one('SELECT * FROM monthly_settlements WHERE month = ?', month);
    if (!row) throw new NotFoundError('Acerto');
    run('DELETE FROM monthly_settlements WHERE month = ?', month);
    return { removed: true, id: row.id as string };
  }

  /* ---------- remoções simples ---------- */

  const remover =
    <T>(table: string, get: (id: string) => T) =>
    (id: string): RemovalResult<T> => {
      get(id);
      run(`DELETE FROM ${table} WHERE id = ?`, id);
      return { removed: true, id };
    };

  /* ---------- backup ---------- */

  function clearAllUnsafe() {
    for (const table of TABLES) run(`DELETE FROM ${table}`);
  }

  function clearAll(): FinanceState {
    inTransaction(db, clearAllUnsafe);
    return getState();
  }

  /** Substitui todo o conteúdo pelo backup (já validado), preservando ids. */
  function importState(state: FinanceState): FinanceState {
    inTransaction(db, () => {
      clearAllUnsafe();
      updateSettings(state.settings);
      for (const i of state.incomes) {
        writeIncome(i.id, i, true);
        if (i.endMonth) run('UPDATE incomes SET end_month = ? WHERE id = ?', i.endMonth, i.id);
      }
      for (const t of state.transactions) writeTransaction(t.id, t, true);
      for (const f of state.fixedExpenses) {
        writeFixedUnsafe(f);
      }
      for (const c of state.cards) writeCard(c.id, c, true);
      for (const e of state.cardExpenses) {
        run(
          `INSERT INTO card_expenses (id, card_id, description, amount_total_cents, installments_count, current_installment, purchase_date, category, shared, first_due_month)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          e.id, e.cardId, e.description, toCents(e.amountTotal), e.installmentsCount, e.currentInstallment, e.purchaseDate, e.category, bool(e.shared), e.firstDueMonth,
        );
      }
      for (const i of state.cardInstallments) {
        run('INSERT INTO card_installments (id, expense_id, number, amount_cents, due_month) VALUES (?, ?, ?, ?, ?)', i.id, i.expenseId, i.number, toCents(i.amount), i.dueMonth);
      }
      for (const p of state.payslips) writePayslipUnsafe(p.id, p);
      for (const w of state.benefitWallets) {
        writeWallet(w.id, w, true);
        if (w.endMonth) run('UPDATE benefit_wallets SET end_month = ? WHERE id = ?', w.endMonth, w.id);
      }
      for (const t of state.benefitTransactions) writeBenefitTx(t.id, t, true);
      for (const s of state.settlements) {
        run(
          `INSERT INTO monthly_settlements (id, month, from_person, to_person, amount_cents, note, settled_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          s.id, s.month, s.fromPerson, s.toPerson, toCents(s.amount), s.note ?? null, s.settledAt,
        );
      }
    });
    return getState();
  }

  /** Inserção de holerite dentro de uma transação já aberta (import). */
  function writePayslipUnsafe(id: string, input: PayslipInput) {
    run(
      `INSERT INTO payslips (id, owner, employer, role, competence, payment_date, base_salary_cents, fgts_base_cents, fgts_month_cents,
         irrf_base_cents, project_forward, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id, input.owner, input.employer, input.role, input.competence, input.paymentDate, toCents(input.baseSalary), toCents(input.fgtsBase),
      toCents(input.fgtsMonth), toCents(input.irrfBase), bool(input.projectForward), input.notes ?? null,
    );
    input.items.forEach((item, position) =>
      run(
        `INSERT INTO payslip_items (payslip_id, position, code, description, type, amount_cents, quantity) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        id, position, item.code, item.description, item.type, toCents(item.amount), item.quantity ?? null,
      ),
    );
  }

  /** Inserção de conta fixa dentro de uma transação já aberta (import). */
  function writeFixedUnsafe(f: FixedExpenseRecord) {
    run(
      `INSERT INTO fixed_expenses (id, name, amount_cents, due_day, category, auto_renew, paid_by, shared, start_month, end_month)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      f.id, f.name, toCents(f.amount), f.dueDay, f.category, bool(f.autoRenew), f.paidBy, bool(f.shared), f.startMonth, f.endMonth ?? null,
    );
    for (const m of new Set(f.paidMonths)) run('INSERT INTO fixed_payments (fixed_id, month) VALUES (?, ?)', f.id, m);
  }

  /** Estatísticas para a tela de configurações. */
  function stats() {
    const counts: Record<string, number> = {};
    for (const table of [...TABLES, 'couple_settings']) counts[table] = (one(`SELECT COUNT(*) AS n FROM ${table}`) as Row).n as number;
    const version = (one('PRAGMA user_version') as Row).user_version as number;
    return { counts, schemaVersion: version };
  }

  return {
    getState,
    getSettings,
    updateSettings,
    createIncome: (input: IncomeInput) => writeIncome(newId('inc'), input, true),
    updateIncome: (id: string, input: IncomeInput) => (getIncome(id), writeIncome(id, input, false)),
    removeIncome,
    createTransaction: (input: TransactionInput) => writeTransaction(newId('tx'), input, true),
    updateTransaction: (id: string, input: TransactionInput) => writeTransaction(id, input, false),
    removeTransaction: remover('transactions', getTransaction),
    createFixed: (input: FixedExpenseInput) => writeFixed(newId('fx'), input, true),
    updateFixed: (id: string, input: FixedExpenseInput) => writeFixed(id, input, false),
    setFixedPaid,
    removeFixed,
    createCard: (input: CreditCardInput) => writeCard(newId('card'), input, true),
    updateCard: (id: string, input: CreditCardInput) => writeCard(id, input, false),
    removeCard: remover('cards', getCard),
    createCardExpense: (input: CardExpenseInput) => writeCardExpense(newId('ce'), input, true),
    updateCardExpense: (id: string, input: CardExpenseInput) => writeCardExpense(id, input, false),
    removeCardExpense: remover('card_expenses', getCardExpense),
    listInstallments,
    updateInstallment,
    removeInstallment,
    listPayslips,
    getPayslip,
    createPayslip: (input: PayslipInput) => writePayslip(newId('ps'), input, true),
    updatePayslip: (id: string, input: PayslipInput) => writePayslip(id, input, false),
    removePayslip: remover('payslips', getPayslip),
    createWallet: (input: BenefitWalletInput) => writeWallet(newId('wallet'), input, true),
    updateWallet: (id: string, input: BenefitWalletInput) => writeWallet(id, input, false),
    removeWallet,
    createBenefitTx: (input: BenefitTransactionInput) => writeBenefitTx(newId('bt'), input, true),
    updateBenefitTx: (id: string, input: BenefitTransactionInput) => writeBenefitTx(id, input, false),
    removeBenefitTx: remover('benefit_transactions', getBenefitTx),
    recordSettlement,
    removeSettlement,
    upsertUser,
    countUsers,
    loginUser,
    createSession,
    sessionUser,
    removeSession,
    clearAll,
    importState,
    stats,
  };
}

export type Repository = ReturnType<typeof createRepository>;
