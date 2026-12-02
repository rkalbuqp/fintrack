/**
 * Modelo de domínio compartilhado entre o backend (server/) e o frontend (web/).
 *
 * Valores monetários trafegam em reais (number com 2 casas). O banco guarda
 * centavos inteiros e converte na borda.
 */

export type MonthKey = `${number}-${string}`; // "2026-12"
export type ISODate = string; // "2026-12-02"

/** Pessoas do casal. */
export type Person = 'USER' | 'SPOUSE';
/** Titular de uma receita: uma pessoa ou o casal (ex.: conta conjunta). */
export type Owner = Person | 'JOINT';
/** Visão selecionada no app. */
export type Scope = Person | 'COUPLE';

export type CategoryId =
  | 'groceries'
  | 'food'
  | 'housing'
  | 'transport'
  | 'leisure'
  | 'health'
  | 'education'
  | 'shopping'
  | 'subscriptions'
  | 'salary'
  | 'freelance'
  | 'benefits'
  | 'investments'
  | 'other';

export type IncomeKind = 'CLT' | 'PJ_NF' | 'OTHER';
export type BenefitKind = 'VA' | 'VR';
export type PaymentMethod = 'pix' | 'cash' | 'debit' | 'credit' | 'va' | 'vr';
export type TransactionType = 'income' | 'expense';
export type FixedExpenseStatus = 'pending' | 'paid';
export type CardBrand = 'visa' | 'mastercard' | 'elo' | 'amex';

/* ------------------------------------------------------------------ */
/* Configuração do casal                                                */
/* ------------------------------------------------------------------ */

export interface CoupleSettings {
  userName: string;
  spouseName: string;
  /** Parte do usuário no Saldo Livre do casal (0–100). 50 = divisão por dois. */
  userSharePercent: number;
  /** Dia do mês do aniversário de namoro (comemorado todo mês). */
  datingDay: number;
  /** Dia do mês do aniversário de casamento (comemorado todo mês; em meses curtos, no último dia). */
  weddingDay: number;
  /** Mês (1–12) do aniversário anual de casamento. */
  weddingMonth: number;
  /** Ano do casamento (opcional, para contar os anos de casados). */
  weddingYear: number | null;
}

export const DEFAULT_SETTINGS: CoupleSettings = {
  userName: 'Kassia',
  spouseName: 'Micaela',
  userSharePercent: 50,
  datingDay: 16,
  weddingDay: 29,
  weddingMonth: 7,
  weddingYear: null,
};

/* ------------------------------------------------------------------ */
/* Registros persistidos                                                */
/* ------------------------------------------------------------------ */

export interface IncomeRecord {
  id: string;
  description: string;
  amount: number;
  kind: IncomeKind;
  owner: Owner;
  category: CategoryId;
  /** Data de recebimento (prevista ou efetiva). */
  date: ISODate;
  isRecurring: boolean;
  endMonth?: MonthKey | null;
  /** Apenas PJ / NF. */
  nfNumber?: string | null;
  issueDate?: ISODate | null;
}

export interface Transaction {
  id: string;
  description: string;
  amount: number;
  type: TransactionType;
  /** pix | cash | debit. Crédito vira compra no cartão; VA/VR vira lançamento na carteira. */
  paymentMethod: PaymentMethod;
  date: ISODate;
  category: CategoryId;
  paidBy: Person;
  /** true = despesa do casal (entra no acerto); false = pessoal. */
  shared: boolean;
}

export interface FixedExpenseRecord {
  id: string;
  name: string;
  amount: number;
  dueDay: number;
  category: CategoryId;
  autoRenew: boolean;
  paidBy: Person;
  shared: boolean;
  startMonth: MonthKey;
  endMonth?: MonthKey | null;
  paidMonths: MonthKey[];
}

export interface CreditCardRecord {
  id: string;
  name: string;
  last4Digits: string;
  brand: CardBrand;
  colorGradient: string;
  limitTotal: number;
  closingDay: number;
  dueDay: number;
  owner: Person;
}

/**
 * `currentInstallment` indica qual parcela cai na primeira fatura após a compra
 * (1 para compras novas; > 1 ao cadastrar uma compra que já estava em andamento).
 */
export interface CardExpenseRecord {
  id: string;
  cardId: string;
  description: string;
  amountTotal: number;
  installmentsCount: number;
  currentInstallment: number;
  installmentValue: number;
  purchaseDate: ISODate;
  category: CategoryId;
  shared: boolean;
  /** Fatura (mês de vencimento) da primeira parcela gerada. */
  firstDueMonth: MonthKey;
}

/** Parcela gerada no banco para um mês de fatura (pode ser editada ou excluída). */
export interface CardInstallment {
  id: string;
  expenseId: string;
  number: number;
  amount: number;
  dueMonth: MonthKey;
}

/* ------------------------------------------------------------------ */
/* Folha de pagamento                                                   */
/* ------------------------------------------------------------------ */

export interface PayslipItem {
  code: string;
  description: string;
  type: 'earning' | 'deduction';
  amount: number;
  quantity?: number | null;
}

export interface Payslip {
  id: string;
  owner: Person;
  employer: string;
  role: string;
  /** Competência (referência) do holerite. */
  competence: MonthKey;
  /** Data em que o líquido fica disponível — define o mês em que entra como receita. */
  paymentDate: ISODate;
  baseSalary: number;
  fgtsBase: number;
  /** Depósito de FGTS do mês: informativo, não desconta do líquido. */
  fgtsMonth: number;
  irrfBase: number;
  /** Repetir o líquido nos meses seguintes até sair um holerite novo. */
  projectForward: boolean;
  notes: string | null;
  items: PayslipItem[];
}

export interface PayslipTotals {
  earnings: number;
  deductions: number;
  net: number;
}

/** Carteira de benefício (VA ou VR) de uma pessoa, com crédito mensal automático. */
export interface BenefitWallet {
  id: string;
  owner: Person;
  kind: BenefitKind;
  name: string;
  /** Crédito automático por mês (0 = só créditos manuais). */
  monthlyCredit: number;
  creditDay: number;
  startMonth: MonthKey;
  endMonth?: MonthKey | null;
}

export interface BenefitTransaction {
  id: string;
  walletId: string;
  kind: 'credit' | 'debit';
  amount: number;
  date: ISODate;
  description: string;
  category: CategoryId;
}

/** Registro de que o Pix de acerto de um mês foi feito. */
export interface MonthlySettlement {
  id: string;
  month: MonthKey;
  fromPerson: Person;
  toPerson: Person;
  amount: number;
  settledAt: string;
  note?: string | null;
}

export interface FinanceState {
  version: 4;
  settings: CoupleSettings;
  incomes: IncomeRecord[];
  transactions: Transaction[];
  fixedExpenses: FixedExpenseRecord[];
  cards: CreditCardRecord[];
  cardExpenses: CardExpenseRecord[];
  benefitWallets: BenefitWallet[];
  benefitTransactions: BenefitTransaction[];
  settlements: MonthlySettlement[];
  cardInstallments: CardInstallment[];
  payslips: Payslip[];
}

/* ------------------------------------------------------------------ */
/* Payloads de escrita                                                  */
/* ------------------------------------------------------------------ */

export type IncomeInput = Omit<IncomeRecord, 'id' | 'endMonth'>;
export type TransactionInput = Omit<Transaction, 'id'>;
export type FixedExpenseInput = Omit<FixedExpenseRecord, 'id' | 'paidMonths' | 'endMonth'> & { paidThisMonth?: boolean };
export type CreditCardInput = Omit<CreditCardRecord, 'id'>;
export type CardExpenseInput = Omit<CardExpenseRecord, 'id' | 'installmentValue' | 'firstDueMonth'> & {
  /** Opcional: força o mês da 1ª parcela (senão é calculado pelo fechamento do cartão). */
  firstDueMonth?: MonthKey | null;
};
export type PayslipInput = Omit<Payslip, 'id'>;
export type BenefitWalletInput = Omit<BenefitWallet, 'id' | 'endMonth'>;
export type BenefitTransactionInput = Omit<BenefitTransaction, 'id'>;
export type SettlementInput = Omit<MonthlySettlement, 'id' | 'settledAt'>;

/** Resultado de uma remoção: recorrentes com histórico são encerradas, não apagadas. */
export type RemovalResult<T> = { removed: true; id: string } | { removed: false; item: T };

/* ------------------------------------------------------------------ */
/* Visões derivadas                                                     */
/* ------------------------------------------------------------------ */

export type DueAlert = 'overdue' | 'due-soon' | 'none';

/** Despesa fixa resolvida para um mês (o contrato original, com status). */
export interface FixedExpense {
  id: string;
  name: string;
  amount: number;
  dueDay: number;
  category: CategoryId;
  status: FixedExpenseStatus;
  autoRenew: boolean;
}

export interface FixedExpenseOccurrence extends FixedExpense {
  month: MonthKey;
  dueDate: ISODate;
  alert: DueAlert;
  daysUntilDue: number;
  paidBy: Person;
  shared: boolean;
}

export interface IncomeOccurrence extends IncomeRecord {
  sourceId: string;
  month: MonthKey;
  received: boolean;
  /** Receita vinda de um holerite (real ou projetado a partir do último). */
  payslipId?: string;
  projected?: boolean;
}

/** Cartão com o limite disponível calculado. */
export interface CreditCard extends CreditCardRecord {
  limitAvailable: number;
}

export interface InstallmentOccurrence {
  installmentId: string;
  expense: CardExpenseRecord;
  card: CreditCardRecord;
  installmentNumber: number;
  amount: number;
  dueDate: ISODate;
}

export type InvoiceStatus = 'open' | 'closed' | 'paid' | 'future';

export interface CardInvoice {
  card: CreditCard;
  month: MonthKey;
  closingDate: ISODate;
  dueDate: ISODate;
  status: InvoiceStatus;
  items: InstallmentOccurrence[];
  total: number;
}

export interface BenefitSummary {
  wallet: BenefitWallet;
  /** Créditos do mês (automático + manuais). */
  credited: number;
  /** Gastos do mês. */
  spent: number;
  /** Saldo acumulado até a data de corte. */
  balance: number;
  balanceAsOf: ISODate;
}

export interface MonthSummary {
  month: MonthKey;
  incomeExpected: number;
  incomeReceived: number;
  incomeByKind: Record<IncomeKind, number>;
  fixedTotal: number;
  fixedPaid: number;
  fixedPending: number;
  fixedCount: number;
  fixedPaidCount: number;
  cardsTotal: number;
  installmentsCount: number;
  variableExpenses: number;
  freeBalance: number;
  projectedBalance: number;
  commitmentRate: number;
  benefits: BenefitSummary[];
}

/** Uma linha do demonstrativo do acerto. */
export interface SettlementPersonLine {
  person: Person;
  /** Entradas recebidas por esta pessoa (inclui a parte dela nas receitas conjuntas). */
  income: number;
  /** Todas as despesas que esta pessoa pagou no mês (conjuntas e pessoais). */
  sharedPaid: number;
  /** Quanto ficou com ela: entradas recebidas − despesas que pagou. */
  position: number;
  /** A parte dela no Saldo Livre do mês. */
  target: number;
  /** position − target: > 0 deve enviar, < 0 deve receber. */
  difference: number;
}

export interface SettlementSummary {
  month: MonthKey;
  /** Total de receitas recebidas pelo casal no mês. */
  totalIncome: number;
  /** Receitas conjuntas recebidas (já rateadas entre os dois). */
  jointIncome: number;
  /** Total de despesas pagas no mês (fixas, variáveis e cartão). */
  totalShared: number;
  sharedBreakdown: { fixed: number; cards: number; variable: number };
  /** Saldo Livre: receitas recebidas − despesas pagas. É o valor dividido pelo casal. */
  surplus: number;
  userSharePercent: number;
  lines: Record<Person, SettlementPersonLine>;
  /** null quando ninguém deve nada. */
  transfer: { from: Person; to: Person; amount: number } | null;
  /** Acerto registrado para o mês (se houver). */
  recorded: MonthlySettlement | null;
  /** O registro existe mas o valor calculado mudou depois. */
  recordedOutdated: boolean;
}

export type StatementKind = 'income' | 'expense' | 'card' | 'fixed' | 'benefit';

export interface StatementEntry {
  key: string;
  kind: StatementKind;
  description: string;
  detail: string;
  amount: number;
  sign: 1 | -1;
  date: ISODate;
  category: CategoryId;
  person: Owner;
  shared: boolean;
  tags: string[];
  ref:
    | { type: 'transaction'; id: string }
    | { type: 'income'; id: string; recurring: boolean }
    | { type: 'cardExpense'; id: string }
    | { type: 'fixed'; id: string }
    | { type: 'benefit'; id: string }
    | { type: 'benefitAuto'; walletId: string }
    | { type: 'payslip'; id: string; projected: boolean };
  pending?: boolean;
}

export interface DailyFlowPoint {
  day: number;
  label: string;
  income: number;
  expense: number;
}

export interface CategorySlice {
  id: CategoryId;
  name: string;
  value: number;
  color: string;
  share: number;
}

/* ------------------------------------------------------------------ */
/* Histórico e Oliver                                                   */
/* ------------------------------------------------------------------ */

export interface HistoryPoint {
  month: MonthKey;
  income: number;
  expenses: number;
  net: number;
  /** Sobra acumulada desde o primeiro mês com dados. */
  cumulative: number;
  /** Mês ainda em andamento (valores parcialmente projetados). */
  partial: boolean;
}

export type OliverMood = 'joy' | 'calm_proud' | 'curious' | 'sad' | 'angry' | 'celebrate';
export type OliverOutfit = 'none' | 'christmas' | 'newyear' | 'carnival' | 'easter' | 'valentines' | 'saojoao' | 'halloween' | 'anniversary';
export type CoupleOccasion = 'dating_monthly' | 'wedding_monthly' | 'wedding_annual';

export interface OliverState {
  date: ISODate;
  mood: OliverMood;
  outfit: OliverOutfit;
  season: { id: OliverOutfit; label: string } | null;
  occasion: { id: CoupleOccasion; title: string; years: number | null } | null;
  headline: string;
  message: string;
  reasons: string[];
  metrics: {
    monthsWithData: number;
    avgIncome: number;
    avgExpenses: number;
    cumulative: number;
    currentNet: number;
    trend: 'up' | 'down' | 'flat';
  };
}
