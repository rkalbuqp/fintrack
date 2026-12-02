import { getCategoryInfo } from './categories.ts';
import {
  addMonths,
  compareMonth,
  dateInMonth,
  daysBetween,
  daysInMonth,
  monthDiff,
  monthKeyOf,
  parseISODate,
  roundMoney,
  toCents,
} from './format.ts';
import type {
  CardInstallment,
  Payslip,
  PayslipTotals,
  BenefitSummary,
  BenefitTransaction,
  BenefitWallet,
  CardExpenseRecord,
  CardInvoice,
  CategoryId,
  CategorySlice,
  CreditCard,
  CreditCardRecord,
  DailyFlowPoint,
  FinanceState,
  FixedExpenseOccurrence,
  FixedExpenseRecord,
  IncomeKind,
  IncomeOccurrence,
  InstallmentOccurrence,
  InvoiceStatus,
  ISODate,
  MonthKey,
  MonthSummary,
  Person,
  Scope,
  SettlementSummary,
  StatementEntry,
  Transaction,
} from './types.ts';

/** Janela (em dias) para sinalizar uma conta como "vence em breve". */
export const DUE_SOON_WINDOW = 3;

const sum = (values: number[]) => roundMoney(values.reduce((acc, v) => acc + v, 0));

/* ------------------------------------------------------------------ */
/* Visões (individual / casal)                                          */
/* ------------------------------------------------------------------ */

export function personShare(state: FinanceState, person: Person): number {
  const pct = Math.min(100, Math.max(0, state.settings.userSharePercent)) / 100;
  return person === 'USER' ? pct : 1 - pct;
}

/**
 * Recorta o estado para a visão de uma pessoa: o que ela recebe, o que ela paga,
 * os cartões e carteiras dela. Receitas conjuntas entram proporcionalmente.
 */
export function scopeState(state: FinanceState, scope: Scope): FinanceState {
  if (scope === 'COUPLE') return state;
  const share = personShare(state, scope);
  const cards = state.cards.filter((c) => c.owner === scope);
  const cardIds = new Set(cards.map((c) => c.id));
  const expenseIds = new Set(state.cardExpenses.filter((e) => cardIds.has(e.cardId)).map((e) => e.id));
  const wallets = state.benefitWallets.filter((w) => w.owner === scope);
  const walletIds = new Set(wallets.map((w) => w.id));
  return {
    ...state,
    incomes: state.incomes
      .filter((i) => i.owner === scope || i.owner === 'JOINT')
      .map((i) => (i.owner === 'JOINT' ? { ...i, amount: roundMoney(i.amount * share) } : i)),
    transactions: state.transactions.filter((t) => t.paidBy === scope),
    fixedExpenses: state.fixedExpenses.filter((f) => f.paidBy === scope),
    cards,
    cardExpenses: state.cardExpenses.filter((e) => cardIds.has(e.cardId)),
    cardInstallments: state.cardInstallments.filter((i) => expenseIds.has(i.expenseId)),
    payslips: state.payslips.filter((p) => p.owner === scope),
    benefitWallets: wallets,
    benefitTransactions: state.benefitTransactions.filter((t) => walletIds.has(t.walletId)),
  };
}

/* ------------------------------------------------------------------ */
/* Receitas                                                             */
/* ------------------------------------------------------------------ */

export function incomesForMonth(state: FinanceState, month: MonthKey, today: ISODate): IncomeOccurrence[] {
  const result: IncomeOccurrence[] = [];
  for (const income of state.incomes) {
    const startMonth = monthKeyOf(income.date);
    const active = income.isRecurring
      ? compareMonth(month, startMonth) >= 0 && (!income.endMonth || compareMonth(month, income.endMonth) <= 0)
      : startMonth === month;
    if (!active) continue;
    const day = parseISODate(income.date).getDate();
    const date = income.isRecurring ? dateInMonth(month, day) : income.date;
    result.push({ ...income, id: `${income.id}@${month}`, sourceId: income.id, date, month, received: date <= today });
  }
  result.push(...payslipIncomesForMonth(state, month, today));
  return result.sort((a, b) => a.date.localeCompare(b.date));
}

/* ------------------------------------------------------------------ */
/* Folha de pagamento                                                   */
/* ------------------------------------------------------------------ */

export function payslipTotals(p: Pick<Payslip, 'items'>): PayslipTotals {
  const earnings = sum(p.items.filter((i) => i.type === 'earning').map((i) => i.amount));
  const deductions = sum(p.items.filter((i) => i.type === 'deduction').map((i) => i.amount));
  return { earnings, deductions, net: roundMoney(earnings - deductions) };
}

/**
 * O líquido de cada holerite entra como receita CLT no mês do pagamento.
 * Meses seguintes sem holerite próprio repetem o último líquido (projetado),
 * quando `projectForward` está ligado — assim não é preciso lançar nada à mão.
 */
export function payslipIncomesForMonth(state: FinanceState, month: MonthKey, today: ISODate): IncomeOccurrence[] {
  const out: IncomeOccurrence[] = [];
  const groups = new Map<string, Payslip[]>();
  for (const p of state.payslips) {
    const key = `${p.owner}|${p.employer.trim().toLowerCase()}`;
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  for (const slips of groups.values()) {
    const sorted = [...slips].sort((a, b) => a.paymentDate.localeCompare(b.paymentDate));
    const exact = sorted.filter((p) => monthKeyOf(p.paymentDate) === month);
    const toOccurrence = (p: Payslip, date: ISODate, projected: boolean): IncomeOccurrence => ({
      id: `payslip:${p.id}@${month}`,
      sourceId: p.id,
      payslipId: p.id,
      projected,
      description: `${projected ? 'Folha prevista' : 'Folha'} — ${p.employer}`,
      amount: payslipTotals(p).net,
      kind: 'CLT',
      owner: p.owner,
      category: 'salary',
      date,
      isRecurring: false,
      month,
      received: !projected && date <= today,
    });
    if (exact.length > 0) {
      exact.forEach((p) => out.push(toOccurrence(p, p.paymentDate, false)));
      continue;
    }
    const last = [...sorted].reverse().find((p) => monthKeyOf(p.paymentDate) < month);
    if (last && last.projectForward) {
      const date = dateInMonth(month, parseISODate(last.paymentDate).getDate());
      out.push({ ...toOccurrence(last, date, true), received: false });
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Despesas fixas                                                       */
/* ------------------------------------------------------------------ */

function isFixedActive(record: FixedExpenseRecord, month: MonthKey): boolean {
  if (compareMonth(month, record.startMonth) < 0) return false;
  if (record.endMonth && compareMonth(month, record.endMonth) > 0) return false;
  return record.autoRenew || record.startMonth === month;
}

export function fixedExpensesForMonth(state: FinanceState, month: MonthKey, today: ISODate): FixedExpenseOccurrence[] {
  return state.fixedExpenses
    .filter((record) => isFixedActive(record, month))
    .map((record): FixedExpenseOccurrence => {
      const status = record.paidMonths.includes(month) ? 'paid' : 'pending';
      const dueDate = dateInMonth(month, record.dueDay);
      const daysUntilDue = daysBetween(today, dueDate);
      let alert: FixedExpenseOccurrence['alert'] = 'none';
      if (status === 'pending') {
        if (daysUntilDue < 0) alert = 'overdue';
        else if (daysUntilDue <= DUE_SOON_WINDOW) alert = 'due-soon';
      }
      return {
        id: record.id,
        name: record.name,
        amount: record.amount,
        dueDay: record.dueDay,
        category: record.category,
        autoRenew: record.autoRenew,
        status,
        month,
        dueDate,
        alert,
        daysUntilDue,
        paidBy: record.paidBy,
        shared: record.shared,
      };
    })
    .sort((a, b) => a.dueDay - b.dueDay || a.name.localeCompare(b.name));
}

/* ------------------------------------------------------------------ */
/* Cartões e parcelas                                                   */
/* ------------------------------------------------------------------ */

/** Compras feitas no dia do fechamento ou depois entram na fatura seguinte. */
export function firstDueMonth(card: Pick<CreditCardRecord, 'closingDay' | 'dueDay'>, purchaseDate: ISODate): MonthKey {
  const purchase = parseISODate(purchaseDate);
  const purchaseMonth = monthKeyOf(purchaseDate);
  const closingDayThisMonth = Math.min(card.closingDay, daysInMonth(purchaseMonth));
  const closingMonth = purchase.getDate() < closingDayThisMonth ? purchaseMonth : addMonths(purchaseMonth, 1);
  return card.dueDay > card.closingDay ? closingMonth : addMonths(closingMonth, 1);
}

/** Divide o total em centavos; a diferença de arredondamento vai para a 1ª parcela. */
export function splitInstallments(amountTotal: number, count: number): { base: number; first: number } {
  const totalCents = toCents(amountTotal);
  const safeCount = Math.max(1, Math.floor(count));
  const baseCents = Math.floor(totalCents / safeCount);
  const firstCents = totalCents - baseCents * (safeCount - 1);
  return { base: baseCents / 100, first: firstCents / 100 };
}

export function installmentAmount(expense: Pick<CardExpenseRecord, 'amountTotal' | 'installmentsCount'>, n: number): number {
  const { base, first } = splitInstallments(expense.amountTotal, expense.installmentsCount);
  return n === 1 ? first : base;
}

export function installmentNumberForMonth(expense: CardExpenseRecord, card: CreditCardRecord, month: MonthKey): number | null {
  void card;
  const offset = monthDiff(expense.firstDueMonth, month);
  if (offset < 0) return null;
  const number = expense.currentInstallment + offset;
  return number <= expense.installmentsCount ? number : null;
}

export function invoiceDates(card: CreditCardRecord, month: MonthKey): { closingDate: ISODate; dueDate: ISODate } {
  const closingMonth = card.dueDay > card.closingDay ? month : addMonths(month, -1);
  return { closingDate: dateInMonth(closingMonth, card.closingDay), dueDate: dateInMonth(month, card.dueDay) };
}

/**
 * Gera as parcelas de uma compra: a parcela `currentInstallment` cai em
 * `firstDueMonth` e as seguintes nos meses subsequentes.
 */
export function generateInstallments(
  expense: Pick<CardExpenseRecord, 'id' | 'amountTotal' | 'installmentsCount' | 'currentInstallment' | 'firstDueMonth'>,
  newId: (n: number) => string,
): CardInstallment[] {
  const out: CardInstallment[] = [];
  for (let n = expense.currentInstallment; n <= expense.installmentsCount; n += 1) {
    out.push({
      id: newId(n),
      expenseId: expense.id,
      number: n,
      amount: installmentAmount(expense, n),
      dueMonth: addMonths(expense.firstDueMonth, n - expense.currentInstallment),
    });
  }
  return out;
}

/** Valor ainda comprometido no limite (parcelas cuja fatura não venceu). */
export function usedLimit(state: FinanceState, card: CreditCardRecord, today: ISODate): number {
  const expenseIds = new Set(state.cardExpenses.filter((e) => e.cardId === card.id).map((e) => e.id));
  let used = 0;
  for (const inst of state.cardInstallments) {
    if (!expenseIds.has(inst.expenseId)) continue;
    if (invoiceDates(card, inst.dueMonth).dueDate >= today) used += inst.amount;
  }
  return roundMoney(used);
}

export function resolveCard(state: FinanceState, card: CreditCardRecord, today: ISODate): CreditCard {
  return { ...card, limitAvailable: roundMoney(card.limitTotal - usedLimit(state, card, today)) };
}

export function resolveCards(state: FinanceState, today: ISODate): CreditCard[] {
  return state.cards.map((card) => resolveCard(state, card, today));
}

export function installmentsForMonth(state: FinanceState, month: MonthKey): InstallmentOccurrence[] {
  const cardsById = new Map(state.cards.map((c) => [c.id, c]));
  const expensesById = new Map(state.cardExpenses.map((e) => [e.id, e]));
  const result: InstallmentOccurrence[] = [];
  for (const inst of state.cardInstallments) {
    if (inst.dueMonth !== month) continue;
    const expense = expensesById.get(inst.expenseId);
    const card = expense && cardsById.get(expense.cardId);
    if (!expense || !card) continue;
    result.push({
      installmentId: inst.id,
      expense: { ...expense, currentInstallment: inst.number },
      card,
      installmentNumber: inst.number,
      amount: inst.amount,
      dueDate: invoiceDates(card, month).dueDate,
    });
  }
  return result.sort((a, b) => b.expense.purchaseDate.localeCompare(a.expense.purchaseDate));
}

/** Série completa de parcelas de uma compra, em ordem. */
export function installmentSeries(state: FinanceState, expenseId: string): CardInstallment[] {
  return state.cardInstallments.filter((i) => i.expenseId === expenseId).sort((a, b) => a.number - b.number);
}

/**
 * open → recebendo compras · future → meses à frente · closed → fechada, aguardando
 * vencimento · paid → vencimento já passou (considerada liquidada)
 */
function invoiceStatus(card: CreditCardRecord, closingDate: ISODate, dueDate: ISODate, today: ISODate): InvoiceStatus {
  if (today > dueDate) return 'paid';
  if (today >= closingDate) return 'closed';
  const previousClosing = dateInMonth(addMonths(monthKeyOf(closingDate), -1), card.closingDay);
  return today >= previousClosing ? 'open' : 'future';
}

export function invoicesForMonth(state: FinanceState, month: MonthKey, today: ISODate): CardInvoice[] {
  const installments = installmentsForMonth(state, month);
  return state.cards.map((record) => {
    const items = installments.filter((i) => i.card.id === record.id);
    const { closingDate, dueDate } = invoiceDates(record, month);
    return {
      card: resolveCard(state, record, today),
      month,
      closingDate,
      dueDate,
      items,
      total: sum(items.map((i) => i.amount)),
      status: invoiceStatus(record, closingDate, dueDate, today),
    };
  });
}

/* ------------------------------------------------------------------ */
/* Lançamentos avulsos                                                  */
/* ------------------------------------------------------------------ */

export function transactionsForMonth(state: FinanceState, month: MonthKey): Transaction[] {
  return state.transactions.filter((t) => monthKeyOf(t.date) === month).sort((a, b) => b.date.localeCompare(a.date));
}

/** Sai da conta (crédito vai para a fatura; VA/VR ficam nas carteiras). */
function isCashExpense(t: Transaction): boolean {
  return t.type === 'expense' && (t.paymentMethod === 'pix' || t.paymentMethod === 'cash' || t.paymentMethod === 'debit');
}
function isCashIncome(t: Transaction): boolean {
  return t.type === 'income' && t.paymentMethod !== 'va' && t.paymentMethod !== 'vr';
}

/* ------------------------------------------------------------------ */
/* VA / VR                                                              */
/* ------------------------------------------------------------------ */

export const BENEFIT_LABEL = { VA: 'Vale-alimentação', VR: 'Vale-refeição' } as const;

function walletActive(wallet: BenefitWallet, month: MonthKey): boolean {
  return compareMonth(month, wallet.startMonth) >= 0 && (!wallet.endMonth || compareMonth(month, wallet.endMonth) <= 0);
}

/** Crédito automático do mês (se houver). */
export function autoCreditFor(wallet: BenefitWallet, month: MonthKey): { date: ISODate; amount: number } | null {
  if (wallet.monthlyCredit <= 0 || !walletActive(wallet, month)) return null;
  return { date: dateInMonth(month, wallet.creditDay), amount: wallet.monthlyCredit };
}

export function benefitTransactionsForMonth(state: FinanceState, month: MonthKey): BenefitTransaction[] {
  return state.benefitTransactions.filter((t) => monthKeyOf(t.date) === month);
}

export function benefitSummary(state: FinanceState, wallet: BenefitWallet, month: MonthKey, today: ISODate): BenefitSummary {
  const monthEnd = dateInMonth(month, 31);
  const cutoff = monthKeyOf(today) < month ? monthEnd : today < monthEnd ? today : monthEnd;
  const txs = state.benefitTransactions.filter((t) => t.walletId === wallet.id);
  const inMonth = txs.filter((t) => monthKeyOf(t.date) === month);
  const auto = autoCreditFor(wallet, month);

  let balance = 0;
  if (wallet.monthlyCredit > 0) {
    for (let m = wallet.startMonth; compareMonth(m, monthKeyOf(cutoff)) <= 0; m = addMonths(m, 1)) {
      const credit = autoCreditFor(wallet, m);
      if (credit && credit.date <= cutoff) balance += credit.amount;
    }
  }
  for (const t of txs) if (t.date <= cutoff) balance += t.kind === 'credit' ? t.amount : -t.amount;

  return {
    wallet,
    credited: roundMoney((auto?.amount ?? 0) + inMonth.filter((t) => t.kind === 'credit').reduce((a, t) => a + t.amount, 0)),
    spent: sum(inMonth.filter((t) => t.kind === 'debit').map((t) => t.amount)),
    balance: roundMoney(balance),
    balanceAsOf: cutoff,
  };
}

/* ------------------------------------------------------------------ */
/* Resumo do mês (KPIs)                                                 */
/* ------------------------------------------------------------------ */

export function summarizeMonth(state: FinanceState, month: MonthKey, today: ISODate): MonthSummary {
  const incomes = incomesForMonth(state, month, today);
  const fixed = fixedExpensesForMonth(state, month, today);
  const installments = installmentsForMonth(state, month);
  const transactions = transactionsForMonth(state, month);

  const variableIncome = transactions.filter(isCashIncome);
  const incomeExpected = sum([...incomes.map((i) => i.amount), ...variableIncome.map((t) => t.amount)]);
  const incomeReceived = sum([
    ...incomes.filter((i) => i.received).map((i) => i.amount),
    ...variableIncome.filter((t) => t.date <= today).map((t) => t.amount),
  ]);
  const incomeByKind: Record<IncomeKind, number> = { CLT: 0, PJ_NF: 0, OTHER: 0 };
  for (const i of incomes) incomeByKind[i.kind] = roundMoney(incomeByKind[i.kind] + i.amount);
  incomeByKind.OTHER = roundMoney(incomeByKind.OTHER + sum(variableIncome.map((t) => t.amount)));

  const fixedTotal = sum(fixed.map((f) => f.amount));
  const fixedPaid = sum(fixed.filter((f) => f.status === 'paid').map((f) => f.amount));
  const cardsTotal = sum(installments.map((i) => i.amount));
  const variableExpenses = sum(transactions.filter(isCashExpense).map((t) => t.amount));
  const allocated = fixedTotal + cardsTotal + variableExpenses;

  return {
    month,
    incomeExpected,
    incomeReceived,
    incomeByKind,
    fixedTotal,
    fixedPaid,
    fixedPending: roundMoney(fixedTotal - fixedPaid),
    fixedCount: fixed.length,
    fixedPaidCount: fixed.filter((f) => f.status === 'paid').length,
    cardsTotal,
    installmentsCount: installments.length,
    variableExpenses,
    freeBalance: roundMoney(incomeReceived - (fixedPaid + variableExpenses + cardsTotal)),
    projectedBalance: roundMoney(incomeExpected - allocated),
    commitmentRate: incomeExpected > 0 ? allocated / incomeExpected : allocated > 0 ? 1 : 0,
    benefits: state.benefitWallets.map((w) => benefitSummary(state, w, month, today)),
  };
}

/* ------------------------------------------------------------------ */
/* Acerto do casal via Pix                                              */
/* ------------------------------------------------------------------ */

/**
 * O valor dividido pelo casal é o Saldo Livre do mês: receitas recebidas − todas as despesas
 * pagas (contas fixas, gastos variáveis e parcelas do cartão), sejam conjuntas ou pessoais.
 * O Saldo Livre é dividido conforme a proporção configurada (50/50 por padrão) e comparado com o
 * que cada um efetivamente ficou (entradas recebidas − despesas que pagou). VA/VR não entram.
 */
export function settlementForMonth(state: FinanceState, month: MonthKey, today: ISODate): SettlementSummary {
  const userShare = personShare(state, 'USER');
  const incomes = incomesForMonth(state, month, today);
  const fixed = fixedExpensesForMonth(state, month, today);
  const installments = installmentsForMonth(state, month);
  const txs = transactionsForMonth(state, month);

  // Receitas recebidas por pessoa (inclusive conjuntas, rateadas depois).
  const receivedOf = (p: Person) =>
    sum([
      ...incomes.filter((i) => i.received && i.owner === p).map((i) => i.amount),
      ...txs.filter((t) => isCashIncome(t) && t.date <= today && t.paidBy === p).map((t) => t.amount),
    ]);
  const jointReceived = sum(incomes.filter((i) => i.received && i.owner === 'JOINT').map((i) => i.amount));

  // Todas as despesas do mês (conjuntas + pessoais), por categoria.
  const fixedExp = fixed.filter((f) => f.status === 'paid');
  const cardExp = installments;
  const varExp = txs.filter(isCashExpense);

  const expenseBreakdown = {
    fixed: sum(fixedExp.map((f) => f.amount)),
    cards: sum(cardExp.map((i) => i.amount)),
    variable: sum(varExp.map((t) => t.amount)),
  };
  const totalExpenses = roundMoney(expenseBreakdown.fixed + expenseBreakdown.cards + expenseBreakdown.variable);

  // Quanto cada pessoa pagou de despesa (qualquer uma, conjunta ou pessoal).
  const paidBy = (p: Person) =>
    sum([
      ...fixedExp.filter((f) => f.paidBy === p).map((f) => f.amount),
      ...cardExp.filter((i) => i.card.owner === p).map((i) => i.amount),
      ...varExp.filter((t) => t.paidBy === p).map((t) => t.amount),
    ]);

  const userReceived = receivedOf('USER');
  const spouseReceived = receivedOf('SPOUSE');
  const totalReceived = roundMoney(userReceived + spouseReceived + jointReceived);
  // Saldo Livre: o valor que o casal vai dividir.
  const freeBalance = roundMoney(totalReceived - totalExpenses);

  // Arredonda a parte do usuário e dá o complemento exato à esposa (os centavos sempre fecham).
  const userJoint = roundMoney(jointReceived * userShare);
  const userTarget = roundMoney(freeBalance * userShare);
  const line = (p: Person, received: number, joint: number, target: number) => {
    const ownReceived = roundMoney(received + joint);
    const expensesPaid = paidBy(p);
    const position = roundMoney(ownReceived - expensesPaid);
    return { person: p, income: ownReceived, sharedPaid: expensesPaid, position, target, difference: roundMoney(position - target) };
  };
  const user = line('USER', userReceived, userJoint, userTarget);
  const spouse = line('SPOUSE', spouseReceived, roundMoney(jointReceived - userJoint), roundMoney(freeBalance - userTarget));

  const amount = Math.abs(user.difference);
  const transfer =
    amount >= 0.01
      ? user.difference > 0
        ? { from: 'USER' as const, to: 'SPOUSE' as const, amount }
        : { from: 'SPOUSE' as const, to: 'USER' as const, amount }
      : null;

  const recorded = state.settlements.find((s) => s.month === month) ?? null;
  const recordedOutdated =
    recorded !== null &&
    (!transfer || recorded.fromPerson !== transfer.from || Math.abs(recorded.amount - transfer.amount) >= 0.01);

  return {
    month,
    totalIncome: totalReceived,
    jointIncome: jointReceived,
    totalShared: totalExpenses,
    sharedBreakdown: expenseBreakdown,
    surplus: freeBalance,
    userSharePercent: Math.round(userShare * 100),
    lines: { USER: user, SPOUSE: spouse },
    transfer,
    recorded,
    recordedOutdated,
  };
}

/* ------------------------------------------------------------------ */
/* Séries para gráficos                                                 */
/* ------------------------------------------------------------------ */

export function categoryBreakdown(state: FinanceState, month: MonthKey, today: ISODate): CategorySlice[] {
  const totals = new Map<CategoryId, number>();
  // Categorias de tom neutro (assinaturas, investimentos, outros) são agrupadas no gráfico.
  const add = (id: CategoryId, value: number) => {
    const key: CategoryId = getCategoryInfo(id).groupInOther ? 'other' : id;
    totals.set(key, (totals.get(key) ?? 0) + value);
  };
  fixedExpensesForMonth(state, month, today).forEach((f) => add(f.category, f.amount));
  installmentsForMonth(state, month).forEach((i) => add(i.expense.category, i.amount));
  transactionsForMonth(state, month).filter(isCashExpense).forEach((t) => add(t.category, t.amount));
  benefitTransactionsForMonth(state, month)
    .filter((t) => t.kind === 'debit')
    .forEach((t) => add(t.category, t.amount));

  const grandTotal = [...totals.values()].reduce((a, b) => a + b, 0);
  return [...totals.entries()]
    .filter(([, value]) => value > 0)
    .map(([id, value]) => {
      const meta = getCategoryInfo(id);
      return { id, name: meta.label, value: roundMoney(value), color: meta.color, share: grandTotal > 0 ? value / grandTotal : 0 };
    })
    .sort((a, b) => b.value - a.value);
}

export function dailyFlow(state: FinanceState, month: MonthKey, today: ISODate): DailyFlowPoint[] {
  const points: DailyFlowPoint[] = Array.from({ length: daysInMonth(month) }, (_, i) => ({
    day: i + 1,
    label: String(i + 1).padStart(2, '0'),
    income: 0,
    expense: 0,
  }));
  const at = (iso: ISODate) => points[parseISODate(iso).getDate() - 1];

  incomesForMonth(state, month, today).forEach((i) => (at(i.date).income += i.amount));
  transactionsForMonth(state, month).forEach((t) => {
    if (isCashIncome(t)) at(t.date).income += t.amount;
    else if (isCashExpense(t)) at(t.date).expense += t.amount;
  });
  fixedExpensesForMonth(state, month, today).forEach((f) => (at(f.dueDate).expense += f.amount));
  invoicesForMonth(state, month, today).forEach((inv) => {
    if (inv.total > 0) at(inv.dueDate).expense += inv.total;
  });
  return points.map((p) => ({ ...p, income: roundMoney(p.income), expense: roundMoney(p.expense) }));
}

/* ------------------------------------------------------------------ */
/* Extrato unificado                                                    */
/* ------------------------------------------------------------------ */

const METHOD_LABEL: Record<Transaction['paymentMethod'], string> = {
  pix: 'Pix',
  cash: 'Dinheiro',
  debit: 'Débito',
  credit: 'Crédito',
  va: 'VA',
  vr: 'VR',
};

export function paymentMethodLabel(method: Transaction['paymentMethod']): string {
  return METHOD_LABEL[method];
}

const INCOME_KIND_LABEL: Record<IncomeKind, string> = { CLT: 'CLT', PJ_NF: 'PJ / NF', OTHER: 'Outra entrada' };
export function incomeKindLabel(kind: IncomeKind): string {
  return INCOME_KIND_LABEL[kind];
}

export function statementForMonth(state: FinanceState, month: MonthKey, today: ISODate): StatementEntry[] {
  const entries: StatementEntry[] = [];
  const sharedTag = (shared: boolean) => (shared ? 'Conjunta' : 'Pessoal');

  incomesForMonth(state, month, today).forEach((i) => {
    entries.push({
      key: `inc-${i.id}`,
      kind: 'income',
      description: i.description,
      detail: i.payslipId
        ? i.projected
          ? 'Líquido do último holerite (previsto)'
          : 'Líquido do holerite'
        : [i.nfNumber ? `NF ${i.nfNumber}` : null, i.issueDate ? `emitida ${i.issueDate.split('-').reverse().slice(0, 2).join('/')}` : null, i.isRecurring ? 'Recorrente' : 'Avulsa']
            .filter(Boolean)
            .join(' · '),
      amount: i.amount,
      sign: 1,
      date: i.date,
      category: i.category,
      person: i.owner,
      shared: i.owner === 'JOINT',
      tags: i.payslipId ? ['Holerite', ...(i.projected ? ['Previsto'] : [])] : [incomeKindLabel(i.kind)],
      ref: i.payslipId ? { type: 'payslip', id: i.payslipId, projected: Boolean(i.projected) } : { type: 'income', id: i.sourceId, recurring: i.isRecurring },
      pending: !i.received,
    });
  });

  transactionsForMonth(state, month).forEach((t) => {
    entries.push({
      key: `tx-${t.id}`,
      kind: t.type === 'income' ? 'income' : 'expense',
      description: t.description,
      detail: paymentMethodLabel(t.paymentMethod),
      amount: t.amount,
      sign: t.type === 'income' ? 1 : -1,
      date: t.date,
      category: t.category,
      person: t.paidBy,
      shared: t.shared,
      tags: t.type === 'expense' ? [sharedTag(t.shared)] : [],
      ref: { type: 'transaction', id: t.id },
      pending: t.date > today,
    });
  });

  installmentsForMonth(state, month).forEach((i) => {
    const parcel = i.expense.installmentsCount > 1 ? ` · ${i.installmentNumber}/${i.expense.installmentsCount}` : ' · à vista';
    entries.push({
      key: `card-${i.expense.id}-${i.installmentNumber}`,
      kind: 'card',
      description: i.expense.description,
      detail: `${i.card.name} •••• ${i.card.last4Digits}${parcel}`,
      amount: i.amount,
      sign: -1,
      date: i.installmentNumber === 1 && monthKeyOf(i.expense.purchaseDate) === month ? i.expense.purchaseDate : i.dueDate,
      category: i.expense.category,
      person: i.card.owner,
      shared: i.expense.shared,
      tags: [sharedTag(i.expense.shared)],
      ref: { type: 'cardExpense', id: i.expense.id },
      pending: i.dueDate >= today,
    });
  });

  fixedExpensesForMonth(state, month, today)
    .filter((f) => f.status === 'paid')
    .forEach((f) => {
      entries.push({
        key: `fx-${f.id}-${month}`,
        kind: 'fixed',
        description: f.name,
        detail: 'Conta fixa paga',
        amount: f.amount,
        sign: -1,
        date: f.dueDate,
        category: f.category,
        person: f.paidBy,
        shared: f.shared,
        tags: [sharedTag(f.shared)],
        ref: { type: 'fixed', id: f.id },
      });
    });

  const walletsById = new Map(state.benefitWallets.map((w) => [w.id, w]));
  for (const wallet of state.benefitWallets) {
    const auto = autoCreditFor(wallet, month);
    if (auto) {
      entries.push({
        key: `auto-${wallet.id}-${month}`,
        kind: 'benefit',
        description: `Crédito ${wallet.name}`,
        detail: 'Crédito mensal automático',
        amount: auto.amount,
        sign: 1,
        date: auto.date,
        category: 'benefits',
        person: wallet.owner,
        shared: false,
        tags: [wallet.kind],
        ref: { type: 'benefitAuto', walletId: wallet.id },
        pending: auto.date > today,
      });
    }
  }
  benefitTransactionsForMonth(state, month).forEach((t) => {
    const wallet = walletsById.get(t.walletId);
    if (!wallet) return;
    entries.push({
      key: `bt-${t.id}`,
      kind: 'benefit',
      description: t.description,
      detail: wallet.name,
      amount: t.amount,
      sign: t.kind === 'credit' ? 1 : -1,
      date: t.date,
      category: t.category,
      person: wallet.owner,
      shared: false,
      tags: [wallet.kind],
      ref: { type: 'benefit', id: t.id },
      pending: t.date > today,
    });
  });

  return entries.sort((a, b) => b.date.localeCompare(a.date) || b.amount - a.amount);
}
