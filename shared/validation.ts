import { isCategoryId } from './categories.ts';
import { monthKeyOf } from './format.ts';
import { firstDueMonth as computeFirstDueMonth, generateInstallments } from './finance.ts';
import {
  DEFAULT_SETTINGS,
  type BenefitTransactionInput,
  type BenefitWalletInput,
  type CardExpenseInput,
  type CoupleSettings,
  type CreditCardInput,
  type FinanceState,
  type FixedExpenseInput,
  type IncomeInput,
  type MonthKey,
  type PayslipInput,
  type PayslipItem,
  type SettlementInput,
  type TransactionInput,
} from './types.ts';

/**
 * Validação de payloads (sem dependências). Cada validador devolve o objeto
 * normalizado ou lança ValidationError com os campos inválidos.
 */

export class ValidationError extends Error {
  readonly fields: Record<string, string>;
  constructor(fields: Record<string, string>) {
    super('Dados inválidos');
    this.fields = fields;
  }
}

type Body = Record<string, unknown>;

const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const PEOPLE = ['USER', 'SPOUSE'] as const;

class Checker {
  readonly errors: Record<string, string> = {};
  readonly body: Body;
  constructor(body: Body) {
    this.body = body;
  }
  text(key: string, max = 120): string {
    const v = this.body[key];
    if (typeof v !== 'string' || !v.trim()) this.errors[key] = 'obrigatório';
    else if (v.trim().length > max) this.errors[key] = `máximo de ${max} caracteres`;
    return typeof v === 'string' ? v.trim() : '';
  }
  optText(key: string, max = 60): string | null {
    const v = this.body[key];
    if (v === undefined || v === null || v === '') return null;
    if (typeof v !== 'string') this.errors[key] = 'texto inválido';
    else if (v.trim().length > max) this.errors[key] = `máximo de ${max} caracteres`;
    return typeof v === 'string' ? v.trim() || null : null;
  }
  money(key: string, allowZero = false): number {
    const v = this.body[key];
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || (!allowZero && v === 0)) {
      this.errors[key] = allowZero ? 'deve ser zero ou positivo' : 'deve ser um valor maior que zero';
    } else if (v > 100_000_000) this.errors[key] = 'valor muito alto';
    return typeof v === 'number' ? Math.round(v * 100) / 100 : 0;
  }
  int(key: string, min: number, max: number, fallback?: number): number {
    const v = this.body[key] ?? fallback;
    if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) this.errors[key] = `inteiro entre ${min} e ${max}`;
    return typeof v === 'number' ? v : (fallback ?? 0);
  }
  bool(key: string, fallback = false): boolean {
    const v = this.body[key];
    if (v === undefined) return fallback;
    if (typeof v !== 'boolean') this.errors[key] = 'deve ser verdadeiro/falso';
    return v === true;
  }
  date(key: string): string {
    const v = this.body[key];
    if (typeof v !== 'string' || !DATE_RE.test(v)) this.errors[key] = 'data no formato AAAA-MM-DD';
    return typeof v === 'string' ? v : '';
  }
  optDate(key: string): string | null {
    const v = this.body[key];
    if (v === undefined || v === null || v === '') return null;
    return this.date(key);
  }
  month(key: string): MonthKey {
    const v = this.body[key];
    if (typeof v !== 'string' || !MONTH_RE.test(v)) this.errors[key] = 'mês no formato AAAA-MM';
    return v as MonthKey;
  }
  oneOf<T extends string>(key: string, options: readonly T[], fallback?: T): T {
    const v = this.body[key] ?? fallback;
    if (typeof v !== 'string' || !options.includes(v as T)) this.errors[key] = `valores aceitos: ${options.join(', ')}`;
    return v as T;
  }
  category(key = 'category') {
    const v = this.body[key];
    if (!isCategoryId(v)) this.errors[key] = 'categoria inválida';
    return v as IncomeInput['category'];
  }
  done<T>(value: T): T {
    if (Object.keys(this.errors).length > 0) throw new ValidationError(this.errors);
    return value;
  }
}

const asBody = (value: unknown): Body => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ValidationError({ body: 'JSON inválido' });
  return value as Body;
};

export function parseIncome(raw: unknown): IncomeInput {
  const c = new Checker(asBody(raw));
  const kind = c.oneOf('kind', ['CLT', 'PJ_NF', 'OTHER'] as const, 'OTHER');
  return c.done({
    description: c.text('description'),
    amount: c.money('amount'),
    kind,
    owner: c.oneOf('owner', ['USER', 'SPOUSE', 'JOINT'] as const, 'USER'),
    category: c.category(),
    date: c.date('date'),
    isRecurring: c.bool('isRecurring'),
    nfNumber: kind === 'PJ_NF' ? c.optText('nfNumber', 40) : null,
    issueDate: kind === 'PJ_NF' ? c.optDate('issueDate') : null,
  });
}

export function parseTransaction(raw: unknown): TransactionInput {
  const c = new Checker(asBody(raw));
  const type = c.oneOf('type', ['income', 'expense'] as const, 'expense');
  // Crédito vira compra no cartão e VA/VR vira lançamento na carteira — não passam por aqui.
  const paymentMethod = c.oneOf('paymentMethod', ['pix', 'cash', 'debit'] as const);
  return c.done({
    description: c.text('description'),
    amount: c.money('amount'),
    type,
    paymentMethod,
    date: c.date('date'),
    category: c.category(),
    paidBy: c.oneOf('paidBy', PEOPLE, 'USER'),
    shared: c.bool('shared', false),
  });
}

export function parseFixedExpense(raw: unknown): FixedExpenseInput {
  const c = new Checker(asBody(raw));
  return c.done({
    name: c.text('name'),
    amount: c.money('amount'),
    dueDay: c.int('dueDay', 1, 31),
    category: c.category(),
    autoRenew: c.bool('autoRenew', true),
    paidBy: c.oneOf('paidBy', PEOPLE, 'USER'),
    shared: c.bool('shared', true),
    startMonth: c.month('startMonth'),
    paidThisMonth: c.bool('paidThisMonth'),
  });
}

export function parseCard(raw: unknown): CreditCardInput {
  const c = new Checker(asBody(raw));
  const last4 = c.body.last4Digits;
  if (typeof last4 !== 'string' || !/^\d{4}$/.test(last4)) c.errors.last4Digits = '4 dígitos';
  const closingDay = c.int('closingDay', 1, 31);
  const dueDay = c.int('dueDay', 1, 31);
  if (closingDay === dueDay) c.errors.dueDay = 'deve ser diferente do fechamento';
  return c.done({
    name: c.text('name', 60),
    last4Digits: String(last4),
    brand: c.oneOf('brand', ['visa', 'mastercard', 'elo', 'amex'] as const),
    colorGradient: c.text('colorGradient', 200),
    limitTotal: c.money('limitTotal'),
    closingDay,
    dueDay,
    owner: c.oneOf('owner', PEOPLE, 'USER'),
  });
}

export function parseCardExpense(raw: unknown): CardExpenseInput {
  const c = new Checker(asBody(raw));
  const installmentsCount = c.int('installmentsCount', 1, 48, 1);
  const currentInstallment = c.int('currentInstallment', 1, 48, 1);
  if (currentInstallment > installmentsCount) c.errors.currentInstallment = 'maior que o número de parcelas';
  return c.done({
    cardId: c.text('cardId', 64),
    description: c.text('description'),
    amountTotal: c.money('amountTotal'),
    installmentsCount,
    currentInstallment,
    purchaseDate: c.date('purchaseDate'),
    category: c.category(),
    shared: c.bool('shared', false),
    firstDueMonth: c.body.firstDueMonth == null || c.body.firstDueMonth === '' ? null : c.month('firstDueMonth'),
  });
}

export function parseInstallmentPatch(raw: unknown): { amount: number } {
  const c = new Checker(asBody(raw));
  return c.done({ amount: c.money('amount') });
}

export function parsePayslip(raw: unknown): PayslipInput {
  const c = new Checker(asBody(raw));
  const itemsRaw = c.body.items;
  const items: PayslipItem[] = [];
  if (!Array.isArray(itemsRaw) || itemsRaw.length === 0) c.errors.items = 'informe ao menos uma rubrica';
  else {
    itemsRaw.forEach((item, idx) => {
      const ic = new Checker(asBody(item));
      const parsed = {
        code: ic.text('code', 12),
        description: ic.text('description', 80),
        type: ic.oneOf('type', ['earning', 'deduction'] as const),
        amount: ic.money('amount'),
        quantity: typeof ic.body.quantity === 'number' ? ic.body.quantity : null,
      };
      for (const [k, v] of Object.entries(ic.errors)) c.errors[`items.${idx}.${k}`] = v;
      items.push(parsed);
    });
    const earnings = items.filter((i) => i.type === 'earning').reduce((a, i) => a + i.amount, 0);
    const deductions = items.filter((i) => i.type === 'deduction').reduce((a, i) => a + i.amount, 0);
    if (earnings <= 0) c.errors.items = 'precisa de ao menos um provento';
    else if (deductions > earnings) c.errors.items = 'descontos maiores que os proventos';
  }
  return c.done({
    owner: c.oneOf('owner', PEOPLE, 'USER'),
    employer: c.text('employer', 80),
    role: typeof c.body.role === 'string' ? c.body.role.trim().slice(0, 80) : '',
    competence: c.month('competence'),
    paymentDate: c.date('paymentDate'),
    baseSalary: c.money('baseSalary', true),
    fgtsBase: c.money('fgtsBase', true),
    fgtsMonth: c.money('fgtsMonth', true),
    irrfBase: c.money('irrfBase', true),
    projectForward: c.bool('projectForward', true),
    notes: c.optText('notes', 300),
    items,
  });
}

export function parseBenefitWallet(raw: unknown): BenefitWalletInput {
  const c = new Checker(asBody(raw));
  const kind = c.oneOf('kind', ['VA', 'VR'] as const);
  return c.done({
    owner: c.oneOf('owner', PEOPLE, 'USER'),
    kind,
    name: c.text('name', 60),
    monthlyCredit: c.money('monthlyCredit', true),
    creditDay: c.int('creditDay', 1, 31, 1),
    startMonth: c.month('startMonth'),
  });
}

export function parseBenefitTransaction(raw: unknown): BenefitTransactionInput {
  const c = new Checker(asBody(raw));
  return c.done({
    walletId: c.text('walletId', 64),
    kind: c.oneOf('kind', ['credit', 'debit'] as const),
    amount: c.money('amount'),
    date: c.date('date'),
    description: c.text('description'),
    category: c.category(),
  });
}

export function parseSettlement(raw: unknown): SettlementInput {
  const c = new Checker(asBody(raw));
  const fromPerson = c.oneOf('fromPerson', PEOPLE);
  const toPerson = c.oneOf('toPerson', PEOPLE);
  if (fromPerson === toPerson) c.errors.toPerson = 'deve ser a outra pessoa';
  return c.done({ month: c.month('month'), fromPerson, toPerson, amount: c.money('amount'), note: c.optText('note', 200) });
}

export interface LoginInput {
  email: string;
  password: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Credenciais do app: a senha vem em texto puro e vira hash no banco. */
export function parseLogin(raw: unknown): LoginInput {
  const c = new Checker(asBody(raw));
  const email = c.text('email', 120).toLowerCase();
  if (email && !EMAIL_RE.test(email)) c.errors.email = 'e-mail inválido';
  const password = typeof c.body.password === 'string' ? c.body.password : '';
  if (!password) c.errors.password = 'informe a senha';
  else if (password.length > 100) c.errors.password = 'máximo de 100 caracteres';
  return c.done({ email, password });
}

export function parseSettings(raw: unknown): CoupleSettings {
  const c = new Checker(asBody(raw));
  const weddingYear = c.body.weddingYear;
  if (weddingYear != null && weddingYear !== '' && (typeof weddingYear !== 'number' || !Number.isInteger(weddingYear) || weddingYear < 1950 || weddingYear > 2100)) {
    c.errors.weddingYear = 'ano entre 1950 e 2100';
  }
  return c.done({
    userName: c.text('userName', 40),
    spouseName: c.text('spouseName', 40),
    userSharePercent: c.int('userSharePercent', 0, 100, 50),
    datingDay: c.int('datingDay', 1, 31, DEFAULT_SETTINGS.datingDay),
    weddingDay: c.int('weddingDay', 1, 31, DEFAULT_SETTINGS.weddingDay),
    weddingMonth: c.int('weddingMonth', 1, 12, DEFAULT_SETTINGS.weddingMonth),
    weddingYear: typeof weddingYear === 'number' ? weddingYear : null,
  });
}

export function parseMonth(raw: unknown, key = 'month'): MonthKey {
  const c = new Checker({ [key]: raw });
  return c.done(c.month(key));
}

/* ------------------------------------------------------------------ */
/* Backup                                                               */
/* ------------------------------------------------------------------ */

const ID_RE = /^[A-Za-z0-9_.:-]{1,64}$/;

/**
 * Converte um backup da versão 1/2 (VA/VR como receitas com `wallet`) para a v3
 * (carteiras de benefício). Tudo é atribuído ao usuário.
 */
function upgradeLegacy(body: Body): Body {
  const incomes = (body.incomes as Body[]) ?? [];
  const transactions = (body.transactions as Body[]) ?? [];
  const wallets: Body[] = [];
  const benefitTxs: Body[] = [];
  const walletFor = (kind: 'VA' | 'VR', startMonth: string) => {
    let w = wallets.find((x) => x.kind === kind);
    if (!w) {
      w = { id: `wallet_${kind.toLowerCase()}`, owner: 'USER', kind, name: kind === 'VA' ? 'Vale-alimentação' : 'Vale-refeição', monthlyCredit: 0, creditDay: 1, startMonth };
      wallets.push(w);
    }
    return w;
  };
  const keptIncomes: Body[] = [];
  for (const i of incomes) {
    if (i.wallet === 'va' || i.wallet === 'vr') {
      const kind = i.wallet === 'va' ? 'VA' : 'VR';
      const date = String(i.date);
      const w = walletFor(kind, monthKeyOf(date));
      if (i.isRecurring && !w.monthlyCredit) {
        w.monthlyCredit = i.amount;
        w.creditDay = Number(date.slice(8, 10)) || 1;
        w.startMonth = monthKeyOf(date);
        if (i.endMonth) w.endMonth = i.endMonth;
      } else {
        benefitTxs.push({ id: `bt_${i.id}`, walletId: w.id, kind: 'credit', amount: i.amount, date, description: i.description, category: 'benefits' });
      }
    } else {
      keptIncomes.push({ kind: i.category === 'salary' ? 'CLT' : 'OTHER', owner: 'USER', ...i });
    }
  }
  const keptTxs: Body[] = [];
  for (const t of transactions) {
    if (t.paymentMethod === 'va' || t.paymentMethod === 'vr') {
      const w = walletFor(t.paymentMethod === 'va' ? 'VA' : 'VR', monthKeyOf(String(t.date)));
      benefitTxs.push({ id: `bt_${t.id}`, walletId: w.id, kind: t.type === 'income' ? 'credit' : 'debit', amount: t.amount, date: t.date, description: t.description, category: t.category });
    } else if (t.paymentMethod !== 'credit') {
      keptTxs.push({ paidBy: 'USER', shared: false, ...t });
    }
  }
  return {
    version: 3,
    settings: DEFAULT_SETTINGS as unknown as Body,
    incomes: keptIncomes,
    transactions: keptTxs,
    fixedExpenses: ((body.fixedExpenses as Body[]) ?? []).map((f) => ({ paidBy: 'USER', shared: true, ...f })),
    cards: ((body.cards as Body[]) ?? []).map((c) => ({ owner: 'USER', ...c })),
    cardExpenses: ((body.cardExpenses as Body[]) ?? []).map((e) => ({ shared: false, ...e })),
    benefitWallets: wallets,
    benefitTransactions: benefitTxs,
    settlements: [],
  };
}

/** Valida um backup completo (export do app). Aceita versões 1, 2 e 3. */
export function parseBackup(raw: unknown): FinanceState {
  let body = asBody(raw);
  if (body.version === 1 || body.version === 2) body = upgradeLegacy(body);
  if (body.version === 3) body = { ...body, version: 4, payslips: [], cardInstallments: undefined };
  if (body.version !== 4) throw new ValidationError({ version: 'backup de versão desconhecida' });

  const list = (key: string) => {
    const v = body[key] ?? [];
    if (!Array.isArray(v)) throw new ValidationError({ [key]: 'lista inválida' });
    return v as Body[];
  };
  const withId = <T>(item: Body, parsed: T) => {
    if (typeof item.id !== 'string' || !ID_RE.test(item.id)) throw new ValidationError({ id: `id inválido: ${String(item.id)}` });
    return { ...parsed, id: item.id };
  };
  const months = (v: unknown): MonthKey[] =>
    Array.isArray(v) ? [...new Set(v.filter((m): m is MonthKey => typeof m === 'string' && MONTH_RE.test(m)))] : [];
  const optMonth = (v: unknown) => (typeof v === 'string' && MONTH_RE.test(v) ? (v as MonthKey) : null);

  const cards = list('cards').map((c) => withId(c, parseCard(c)));
  const cardIds = new Set(cards.map((c) => c.id));
  const wallets = list('benefitWallets').map((w) => ({ ...withId(w, parseBenefitWallet(w)), endMonth: optMonth(w.endMonth) }));
  const walletIds = new Set(wallets.map((w) => w.id));

  const cardsById = new Map(cards.map((c) => [c.id, c]));
  const cardExpenses = list('cardExpenses')
    .map((e) => withId(e, parseCardExpense(e)))
    .filter((e) => cardIds.has(e.cardId))
    .map((e) => ({
      ...e,
      installmentValue: 0,
      firstDueMonth: e.firstDueMonth ?? computeFirstDueMonth(cardsById.get(e.cardId)!, e.purchaseDate),
    }));
  const expenseIds = new Set(cardExpenses.map((e) => e.id));
  // Parcelas: usa as do backup (com edições) ou gera a partir das compras.
  const storedInstallments = Array.isArray(body.cardInstallments)
    ? (body.cardInstallments as Body[])
        .filter((i) => typeof i.expenseId === 'string' && expenseIds.has(i.expenseId))
        .map((i) => {
          const c = new Checker(i);
          return withId(i, c.done({ expenseId: String(i.expenseId), number: c.int('number', 1, 48), amount: c.money('amount'), dueMonth: c.month('dueMonth') }));
        })
    : null;
  const cardInstallments =
    storedInstallments ??
    cardExpenses.flatMap((e) => generateInstallments(e, (n) => `${e.id}_p${n}`));

  return {
    version: 4,
    settings: body.settings ? parseSettings({ ...DEFAULT_SETTINGS, ...(body.settings as Body) }) : DEFAULT_SETTINGS,
    incomes: list('incomes').map((i) => ({ ...withId(i, parseIncome(i)), endMonth: optMonth(i.endMonth) })),
    transactions: list('transactions').map((t) => withId(t, parseTransaction(t))),
    fixedExpenses: list('fixedExpenses').map((f) => {
      const { paidThisMonth: _ignored, ...rest } = parseFixedExpense(f);
      return { ...withId(f, rest), endMonth: optMonth(f.endMonth), paidMonths: months(f.paidMonths) };
    }),
    cards,
    cardExpenses,
    cardInstallments,
    payslips: list('payslips').map((p) => withId(p, parsePayslip(p))),
    benefitWallets: wallets,
    benefitTransactions: list('benefitTransactions')
      .map((t) => withId(t, parseBenefitTransaction(t)))
      .filter((t) => walletIds.has(t.walletId)),
    settlements: list('settlements').map((s) => ({
      ...withId(s, parseSettlement(s)),
      settledAt: typeof s.settledAt === 'string' ? s.settledAt : new Date().toISOString(),
    })),
  };
}
