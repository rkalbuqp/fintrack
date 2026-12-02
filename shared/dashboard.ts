import {
  benefitSummary,
  benefitTransactionsForMonth,
  categoryBreakdown,
  dailyFlow,
  fixedExpensesForMonth,
  incomesForMonth,
  invoicesForMonth,
  payslipTotals,
  resolveCards,
  scopeState,
  settlementForMonth,
  statementForMonth,
  summarizeMonth,
} from './finance.ts';
import { oliverState } from './oliver.ts';
import type { FinanceState, ISODate, MonthKey, Scope } from './types.ts';

/**
 * Tudo o que uma tela do mês precisa, já calculado no servidor.
 * Usado pelo app Android nativo para não duplicar as regras de negócio.
 */
export function buildDashboard(state: FinanceState, month: MonthKey, scope: Scope, today: ISODate) {
  const view = scopeState(state, scope);
  return {
    month,
    scope,
    today,
    settings: state.settings,
    summary: summarizeMonth(view, month, today),
    statement: statementForMonth(view, month, today),
    categories: categoryBreakdown(view, month, today),
    dailyFlow: dailyFlow(view, month, today),
    fixed: fixedExpensesForMonth(view, month, today),
    cards: resolveCards(view, today),
    invoices: invoicesForMonth(view, month, today),
    incomes: incomesForMonth(view, month, today),
    wallets: view.benefitWallets.map((w) => benefitSummary(view, w, month, today)),
    benefitTransactions: benefitTransactionsForMonth(view, month),
    payslips: [...view.payslips]
      .sort((a, b) => b.competence.localeCompare(a.competence))
      .map((p) => ({ ...p, totals: payslipTotals(p) })),
    // O acerto e o Oliver olham sempre o casal inteiro.
    settlement: settlementForMonth(state, month, today),
    settlements: [...state.settlements].sort((a, b) => b.month.localeCompare(a.month)),
    oliver: oliverState(state, today),
  };
}
