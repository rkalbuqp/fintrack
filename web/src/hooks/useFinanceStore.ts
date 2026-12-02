import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { backend } from '../api';
import { buildSeedState } from '@shared/seed';
import { DEFAULT_SETTINGS } from '@shared/types';
import type {
  BenefitTransactionInput,
  BenefitWalletInput,
  CardExpenseInput,
  CoupleSettings,
  CreditCardInput,
  FinanceState,
  FixedExpenseInput,
  IncomeInput,
  MonthKey,
  PayslipInput,
  RemovalResult,
  SettlementInput,
  TransactionInput,
} from '@shared/types';

/* ------------------------------------------------------------------ */
/* Cache local do estado (fonte da verdade = backend)                   */
/* ------------------------------------------------------------------ */

type Collection =
  | 'incomes'
  | 'transactions'
  | 'fixedExpenses'
  | 'cards'
  | 'cardExpenses'
  | 'benefitWallets'
  | 'benefitTransactions'
  | 'settlements'
  | 'cardInstallments'
  | 'payslips';
type Entity = { id: string };

type Action =
  | { type: 'replace'; state: FinanceState }
  | { type: 'settings'; settings: CoupleSettings }
  | { type: 'upsert'; collection: Collection; item: Entity; dedupe?: (e: Entity) => boolean }
  | { type: 'remove'; collection: Collection; id: string }
  | { type: 'cardExpenseSaved'; expense: Entity & { id: string }; installments: Array<Entity & { expenseId: string }> };

export const EMPTY_STATE: FinanceState = {
  version: 4,
  settings: DEFAULT_SETTINGS,
  incomes: [],
  transactions: [],
  fixedExpenses: [],
  cards: [],
  cardExpenses: [],
  benefitWallets: [],
  benefitTransactions: [],
  settlements: [],
  cardInstallments: [],
  payslips: [],
};

function reducer(state: FinanceState, action: Action): FinanceState {
  switch (action.type) {
    case 'replace':
      return action.state;
    case 'settings':
      return { ...state, settings: action.settings };
    case 'upsert': {
      let list = state[action.collection] as Entity[];
      if (action.dedupe) list = list.filter((e) => e.id === action.item.id || !action.dedupe!(e));
      const exists = list.some((e) => e.id === action.item.id);
      const next = exists ? list.map((e) => (e.id === action.item.id ? action.item : e)) : [...list, action.item];
      return { ...state, [action.collection]: next };
    }
    case 'cardExpenseSaved': {
      const exists = state.cardExpenses.some((e) => e.id === action.expense.id);
      return {
        ...state,
        cardExpenses: (exists
          ? state.cardExpenses.map((e) => (e.id === action.expense.id ? action.expense : e))
          : [...state.cardExpenses, action.expense]) as FinanceState['cardExpenses'],
        cardInstallments: [
          ...state.cardInstallments.filter((i) => i.expenseId !== action.expense.id),
          ...(action.installments as FinanceState['cardInstallments']),
        ],
      };
    }
    case 'remove': {
      const next: FinanceState = {
        ...state,
        [action.collection]: (state[action.collection] as Entity[]).filter((e) => e.id !== action.id),
      };
      // Espelha as exclusões em cascata do banco.
      if (action.collection === 'cards') {
        const gone = new Set(state.cardExpenses.filter((e) => e.cardId === action.id).map((e) => e.id));
        next.cardExpenses = state.cardExpenses.filter((e) => e.cardId !== action.id);
        next.cardInstallments = state.cardInstallments.filter((i) => !gone.has(i.expenseId));
      }
      if (action.collection === 'cardExpenses') next.cardInstallments = state.cardInstallments.filter((i) => i.expenseId !== action.id);
      if (action.collection === 'benefitWallets') {
        next.benefitTransactions = state.benefitTransactions.filter((t) => t.walletId !== action.id);
      }
      return next;
    }
  }
}

export type LoadStatus = 'loading' | 'ready' | 'error';

export function useFinanceStore() {
  const [state, dispatch] = useReducer(reducer, EMPTY_STATE);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setStatus('loading');
    try {
      dispatch({ type: 'replace', state: await backend.loadState() });
      setStatus('ready');
      setLoadError(null);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Falha ao carregar os dados');
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const actions = useMemo(() => {
    const save =
      (collection: Collection) =>
      async <T extends Entity>(promise: Promise<T>): Promise<T> => {
        const item = await promise;
        dispatch({ type: 'upsert', collection, item });
        return item;
      };
    const drop =
      (collection: Collection) =>
      async <T extends Entity>(promise: Promise<RemovalResult<T>>) => {
        const result = await promise;
        if (result.removed) dispatch({ type: 'remove', collection, id: result.id });
        else dispatch({ type: 'upsert', collection, item: result.item });
        return result;
      };
    const replace = async (promise: Promise<FinanceState>) => {
      const next = await promise;
      dispatch({ type: 'replace', state: next });
      return next;
    };

    return {
      saveSettings: async (input: CoupleSettings) => {
        const settings = await backend.updateSettings(input);
        dispatch({ type: 'settings', settings });
        return settings;
      },

      saveIncome: (input: IncomeInput, id?: string) => save('incomes')(id ? backend.updateIncome(id, input) : backend.createIncome(input)),
      removeIncome: (id: string, fromMonth: MonthKey) => drop('incomes')(backend.removeIncome(id, fromMonth)),

      saveTransaction: (input: TransactionInput, id?: string) =>
        save('transactions')(id ? backend.updateTransaction(id, input) : backend.createTransaction(input)),
      removeTransaction: (id: string) => drop('transactions')(backend.removeTransaction(id)),

      saveFixedExpense: (input: FixedExpenseInput, id?: string) =>
        save('fixedExpenses')(id ? backend.updateFixedExpense(id, input) : backend.createFixedExpense(input)),
      setFixedExpensePaid: (id: string, month: MonthKey, paid: boolean) => save('fixedExpenses')(backend.setFixedExpensePaid(id, month, paid)),
      removeFixedExpense: (id: string, fromMonth: MonthKey) => drop('fixedExpenses')(backend.removeFixedExpense(id, fromMonth)),

      saveCard: (input: CreditCardInput, id?: string) => save('cards')(id ? backend.updateCard(id, input) : backend.createCard(input)),
      removeCard: (id: string) => drop('cards')(backend.removeCard(id)),

      saveCardExpense: async (input: CardExpenseInput, id?: string) => {
        const saved = await (id ? backend.updateCardExpense(id, input) : backend.createCardExpense(input));
        dispatch({ type: 'cardExpenseSaved', expense: saved.expense, installments: saved.installments });
        return saved;
      },
      removeCardExpense: (id: string) => drop('cardExpenses')(backend.removeCardExpense(id)),
      updateInstallment: (id: string, amount: number) => save('cardInstallments')(backend.updateInstallment(id, amount)),
      removeInstallment: async (id: string, expenseId: string) => {
        const result = await backend.removeInstallment(id);
        dispatch({ type: 'remove', collection: 'cardInstallments', id });
        if (result.expenseRemoved) dispatch({ type: 'remove', collection: 'cardExpenses', id: expenseId });
        return result;
      },

      savePayslip: (input: PayslipInput, id?: string) => save('payslips')(id ? backend.updatePayslip(id, input) : backend.createPayslip(input)),
      removePayslip: (id: string) => drop('payslips')(backend.removePayslip(id)),

      saveWallet: (input: BenefitWalletInput, id?: string) =>
        save('benefitWallets')(id ? backend.updateWallet(id, input) : backend.createWallet(input)),
      removeWallet: (id: string, fromMonth: MonthKey) => drop('benefitWallets')(backend.removeWallet(id, fromMonth)),

      saveBenefitTransaction: (input: BenefitTransactionInput, id?: string) =>
        save('benefitTransactions')(id ? backend.updateBenefitTransaction(id, input) : backend.createBenefitTransaction(input)),
      removeBenefitTransaction: (id: string) => drop('benefitTransactions')(backend.removeBenefitTransaction(id)),

      recordSettlement: async (input: SettlementInput) => {
        const item = await backend.recordSettlement(input);
        // Um acerto por mês: substitui o registro anterior do mesmo mês.
        dispatch({ type: 'upsert', collection: 'settlements', item, dedupe: (e) => (e as { month?: string }).month === input.month });
        return item;
      },
      removeSettlement: (month: MonthKey) => drop('settlements')(backend.removeSettlement(month)),

      importBackup: (backup: unknown) => replace(backend.importBackup(backup)),
      loadSample: () => replace(backend.importBackup(buildSeedState())),
      clearAll: () => replace(backend.clearAll()),
      exportBackup: () => backend.exportBackup(),
      info: () => backend.info(),
    };
  }, []);

  return { state, status, loadError, reload, actions };
}

export type FinanceActions = ReturnType<typeof useFinanceStore>['actions'];
