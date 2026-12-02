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
} from '@shared/types';

/** Informações do servidor exibidas em Configurações. */
export interface BackendInfo {
  kind: 'http' | 'hosted';
  label: string;
  details: Array<{ label: string; value: string }>;
  counts?: Record<string, number>;
}

/**
 * Contrato do backend usado pelo frontend. A implementação padrão é a API
 * HTTP (server/); o store só conhece esta interface.
 */
export interface FinanceBackend {
  loadState(): Promise<FinanceState>;
  info(): Promise<BackendInfo>;

  updateSettings(input: CoupleSettings): Promise<CoupleSettings>;

  createIncome(input: IncomeInput): Promise<IncomeRecord>;
  updateIncome(id: string, input: IncomeInput): Promise<IncomeRecord>;
  removeIncome(id: string, fromMonth: MonthKey): Promise<RemovalResult<IncomeRecord>>;

  createTransaction(input: TransactionInput): Promise<Transaction>;
  updateTransaction(id: string, input: TransactionInput): Promise<Transaction>;
  removeTransaction(id: string): Promise<RemovalResult<Transaction>>;

  createFixedExpense(input: FixedExpenseInput): Promise<FixedExpenseRecord>;
  updateFixedExpense(id: string, input: FixedExpenseInput): Promise<FixedExpenseRecord>;
  setFixedExpensePaid(id: string, month: MonthKey, paid: boolean): Promise<FixedExpenseRecord>;
  removeFixedExpense(id: string, fromMonth: MonthKey): Promise<RemovalResult<FixedExpenseRecord>>;

  createCard(input: CreditCardInput): Promise<CreditCardRecord>;
  updateCard(id: string, input: CreditCardInput): Promise<CreditCardRecord>;
  removeCard(id: string): Promise<RemovalResult<CreditCardRecord>>;

  /** Cria/edita a compra e devolve as parcelas geradas para os meses seguintes. */
  createCardExpense(input: CardExpenseInput): Promise<CardExpenseSaved>;
  updateCardExpense(id: string, input: CardExpenseInput): Promise<CardExpenseSaved>;
  removeCardExpense(id: string): Promise<RemovalResult<CardExpenseRecord>>;
  updateInstallment(id: string, amount: number): Promise<CardInstallment>;
  removeInstallment(id: string): Promise<RemovalResult<CardInstallment> & { expenseRemoved: boolean }>;

  createPayslip(input: PayslipInput): Promise<Payslip>;
  updatePayslip(id: string, input: PayslipInput): Promise<Payslip>;
  removePayslip(id: string): Promise<RemovalResult<Payslip>>;

  createWallet(input: BenefitWalletInput): Promise<BenefitWallet>;
  updateWallet(id: string, input: BenefitWalletInput): Promise<BenefitWallet>;
  removeWallet(id: string, fromMonth: MonthKey): Promise<RemovalResult<BenefitWallet>>;

  createBenefitTransaction(input: BenefitTransactionInput): Promise<BenefitTransaction>;
  updateBenefitTransaction(id: string, input: BenefitTransactionInput): Promise<BenefitTransaction>;
  removeBenefitTransaction(id: string): Promise<RemovalResult<BenefitTransaction>>;

  recordSettlement(input: SettlementInput): Promise<MonthlySettlement>;
  removeSettlement(month: MonthKey): Promise<RemovalResult<MonthlySettlement>>;

  exportBackup(): Promise<FinanceState>;
  importBackup(backup: unknown): Promise<FinanceState>;
  clearAll(): Promise<FinanceState>;
}

export interface CardExpenseSaved {
  expense: CardExpenseRecord;
  installments: CardInstallment[];
}

/** Erro de API com mensagem pronta para o usuário e campos inválidos (422). */
export class ApiError extends Error {
  status: number;
  fields?: Record<string, string>;
  constructor(status: number, message: string, fields?: Record<string, string>) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}
