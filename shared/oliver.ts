import { addMonths, compareMonth, daysInMonth, formatBRL, monthKeyOf, parseISODate, roundMoney } from './format.ts';
import { fixedExpensesForMonth, installmentsForMonth, resolveCards, summarizeMonth } from './finance.ts';
import type {
  CoupleOccasion,
  CoupleSettings,
  FinanceState,
  HistoryPoint,
  ISODate,
  MonthKey,
  OliverMood,
  OliverOutfit,
  OliverState,
} from './types.ts';

/* ------------------------------------------------------------------ */
/* Histórico geral (todos os meses)                                     */
/* ------------------------------------------------------------------ */

function firstDataMonth(state: FinanceState): MonthKey | null {
  const months: string[] = [
    ...state.incomes.map((i) => i.date.slice(0, 7)),
    ...state.transactions.map((t) => t.date.slice(0, 7)),
    ...state.fixedExpenses.map((f) => f.startMonth),
    ...state.cardInstallments.map((i) => i.dueMonth),
    ...state.payslips.map((p) => p.paymentDate.slice(0, 7)),
  ];
  return months.length ? (months.sort()[0] as MonthKey) : null;
}

/** Receitas × despesas de cada mês, do primeiro mês com dados até o mês de `today`. */
export function monthlyHistory(state: FinanceState, today: ISODate): HistoryPoint[] {
  const start = firstDataMonth(state);
  const current = monthKeyOf(today);
  if (!start || compareMonth(start, current) > 0) return [];
  const out: HistoryPoint[] = [];
  let cumulative = 0;
  for (let m = start; compareMonth(m, current) <= 0; m = addMonths(m, 1)) {
    const s = summarizeMonth(state, m, today);
    const expenses = roundMoney(s.fixedTotal + s.cardsTotal + s.variableExpenses);
    const net = roundMoney(s.incomeExpected - expenses);
    cumulative = roundMoney(cumulative + net);
    out.push({ month: m, income: s.incomeExpected, expenses, net, cumulative, partial: m === current });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Festividades no Brasil                                               */
/* ------------------------------------------------------------------ */

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher). */
export function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

const SEASON_LABEL: Record<Exclude<OliverOutfit, 'none' | 'anniversary'>, string> = {
  christmas: 'Natal',
  newyear: 'Ano Novo',
  carnival: 'Carnaval',
  easter: 'Páscoa',
  valentines: 'Dia dos Namorados',
  saojoao: 'São João',
  halloween: 'Halloween',
};

/** Festividade ativa na data (ou null). */
export function seasonFor(iso: ISODate): { id: Exclude<OliverOutfit, 'none' | 'anniversary'>; label: string } | null {
  const date = parseISODate(iso);
  const y = date.getFullYear();
  const mo = date.getMonth() + 1;
  const d = date.getDate();
  const dayMs = 86_400_000;
  const easter = easterSunday(y);
  const diff = Math.round((date.getTime() - easter.getTime()) / dayMs);
  const pick = (id: keyof typeof SEASON_LABEL) => ({ id, label: SEASON_LABEL[id] });

  if (mo === 12) return pick('christmas'); // dezembro inteiro
  if (mo === 1 && d <= 7) return pick('newyear'); // Réveillon / Ano Novo
  if (diff >= -51 && diff <= -46) return pick('carnival'); // sábado de Carnaval → Quarta de Cinzas
  if (diff >= -7 && diff <= 0) return pick('easter'); // Domingo de Ramos → Páscoa
  if (mo === 6 && d >= 9 && d <= 15) return pick('valentines'); // semana do 12/06
  if (mo === 6) return pick('saojoao'); // festas juninas
  if (mo === 10) return pick('halloween');
  return null;
}

/* ------------------------------------------------------------------ */
/* Datas do casal                                                       */
/* ------------------------------------------------------------------ */

/** Dia efetivo de uma comemoração mensal: em meses curtos, cai no último dia (ex.: 29 → 28/02). */
export function effectiveDay(day: number, year: number, month: number): number {
  const key = `${year}-${String(month).padStart(2, '0')}` as MonthKey;
  return Math.min(day, daysInMonth(key));
}

export function coupleOccasion(
  iso: ISODate,
  settings: Pick<CoupleSettings, 'datingDay' | 'weddingDay' | 'weddingMonth' | 'weddingYear'>,
): OliverState['occasion'] {
  const date = parseISODate(iso);
  const y = date.getFullYear();
  const mo = date.getMonth() + 1;
  const d = date.getDate();
  const isWeddingDay = d === effectiveDay(settings.weddingDay, y, mo);
  if (isWeddingDay && mo === settings.weddingMonth) {
    const years = settings.weddingYear ? y - settings.weddingYear : null;
    return { id: 'wedding_annual', title: years ? `${years} ${years === 1 ? 'ano' : 'anos'} de casados!` : 'Aniversário de casamento!', years };
  }
  if (isWeddingDay) return { id: 'wedding_monthly', title: 'Feliz mêsversário de casamento!', years: null };
  if (d === effectiveDay(settings.datingDay, y, mo)) return { id: 'dating_monthly', title: 'Feliz mêsversário de namoro!', years: null };
  return null;
}

/* ------------------------------------------------------------------ */
/* Humor pelo histórico                                                 */
/* ------------------------------------------------------------------ */

const HEADLINE: Record<OliverMood, string> = {
  joy: 'Oba! O caixa está sorrindo',
  calm_proud: 'Tudo em ordem por aqui',
  curious: 'Hmm… estou observando',
  sad: 'Miau… o orçamento apertou',
  angry: 'Grrr! Os gastos passaram do ponto',
  celebrate: 'Que conquista!',
};

const OCCASION_MESSAGE: Record<CoupleOccasion, string> = {
  dating_monthly: 'Hoje é dia de celebrar mais um mês de namoro. 💕',
  wedding_monthly: 'Mais um mês de casamento — parabéns para vocês! 💍',
  wedding_annual: 'Hoje é o grande dia: aniversário de casamento! 🎉💍',
};

export function oliverState(state: FinanceState, today: ISODate): OliverState {
  const history = monthlyHistory(state, today);
  const withData = history.filter((h) => h.income > 0 || h.expenses > 0);
  const completed = history.filter((h) => !h.partial && (h.income > 0 || h.expenses > 0));
  const basis = completed.length > 0 ? completed : withData;
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const avgIncome = roundMoney(avg(basis.map((h) => h.income)));
  const avgExpenses = roundMoney(avg(basis.map((h) => h.expenses)));
  const current = history[history.length - 1];
  const cumulative = current?.cumulative ?? 0;
  const currentNet = current?.net ?? 0;
  const currentMonth = monthKeyOf(today);

  const lastNets = completed.slice(-3).map((h) => h.net);
  const priorAvgNet = avg(completed.slice(0, -1).map((h) => h.net));
  const lastNet = lastNets[lastNets.length - 1] ?? currentNet;
  const trend: 'up' | 'down' | 'flat' =
    completed.length < 2 ? 'flat' : lastNet > priorAvgNet * 1.05 + 1 ? 'up' : lastNet < priorAvgNet * 0.95 - 1 ? 'down' : 'flat';

  const summary = summarizeMonth(state, currentMonth, today);
  const overLimit = resolveCards(state, today).filter((c) => c.limitAvailable < 0);
  const overdue = fixedExpensesForMonth(state, currentMonth, today).filter((f) => f.alert === 'overdue');
  const endingInstallments = installmentsForMonth(state, currentMonth).filter(
    (i) => i.expense.installmentsCount > 1 && i.installmentNumber === i.expense.installmentsCount,
  );
  const income = summary.incomeExpected;
  const savingsRate = income > 0 ? currentNet / income : 0;
  const committedShare = income > 0 ? (summary.fixedTotal + summary.cardsTotal) / income : 0;
  const expenseSpike = avgExpenses > 0 && (current?.expenses ?? 0) > avgExpenses * 1.25;
  const twoRedMonths = lastNets.length >= 2 && lastNets.slice(-2).every((n) => n < 0);
  const newHigh = history.length > 1 && cumulative > Math.max(...history.slice(0, -1).map((h) => h.cumulative));
  const incomeUp = avgIncome > 0 && income > avgIncome * 1.1;

  const occasion = coupleOccasion(today, state.settings);
  const season = seasonFor(today);
  const reasons: string[] = [];
  let mood: OliverMood;

  if (withData.length === 0) {
    mood = 'curious';
    reasons.push('Ainda não tenho lançamentos para analisar. Que tal cadastrar a folha e as contas fixas?');
  } else if (overLimit.length > 0 || (expenseSpike && currentNet < 0) || (twoRedMonths && cumulative < 0)) {
    mood = 'angry';
    if (overLimit.length) reasons.push(`O limite do cartão ${overLimit.map((c) => c.name).join(', ')} estourou.`);
    if (expenseSpike) reasons.push(`Os gastos deste mês (${formatBRL(current.expenses)}) estão bem acima da média (${formatBRL(avgExpenses)}).`);
    if (twoRedMonths) reasons.push('Foram dois meses seguidos no vermelho.');
  } else if (cumulative < 0 || currentNet < 0 || committedShare > 0.7 || (trend === 'down' && expenseSpike)) {
    mood = 'sad';
    if (currentNet < 0) reasons.push(`A previsão do mês fecha em ${formatBRL(currentNet)}.`);
    if (cumulative < 0) reasons.push(`A sobra acumulada do histórico está negativa (${formatBRL(cumulative)}).`);
    if (committedShare > 0.7) reasons.push(`Fixas e cartões já comprometem ${Math.round(committedShare * 100)}% da renda.`);
  } else if (endingInstallments.length > 0 || occasion?.id === 'wedding_annual' || (newHigh && savingsRate >= 0.3 && completed.length >= 3)) {
    mood = 'celebrate';
    if (endingInstallments.length) reasons.push(`Última parcela de ${endingInstallments.map((i) => i.expense.description).join(', ')} neste mês!`);
    if (newHigh && savingsRate >= 0.3 && completed.length >= 3) reasons.push(`Recorde de sobra acumulada: ${formatBRL(cumulative)}.`);
  } else if (completed.length < 2) {
    mood = 'curious';
    reasons.push(
      completed.length === 0
        ? 'Este é o primeiro mês com dados. Com o mês fechado eu já consigo comparar com a média de vocês.'
        : `Já tenho ${completed.length} mês fechado; com mais um consigo ver a tendência.`,
    );
  } else if ((cumulative > 0 && savingsRate >= 0.2) || incomeUp) {
    mood = 'joy';
    if (incomeUp) reasons.push(`A renda do mês (${formatBRL(income)}) está acima da média (${formatBRL(avgIncome)}).`);
    if (savingsRate >= 0.2) reasons.push(`A previsão é sobrar ${Math.round(savingsRate * 100)}% da renda.`);
  } else if (overdue.length === 0 && currentNet >= 0) {
    mood = 'calm_proud';
    reasons.push('Contas em dia e gastos dentro da média histórica.');
  } else {
    mood = 'curious';
    if (overdue.length) reasons.push(`${overdue.length} conta(s) fixa(s) vencida(s) aguardando pagamento.`);
  }

  // Data especial do casal vira comemoração, a menos que as finanças peçam atenção.
  if (occasion && mood !== 'angry' && mood !== 'sad') mood = 'celebrate';

  const finance = reasons[0] ?? (cumulative >= 0 ? `Sobra acumulada de ${formatBRL(cumulative)}.` : '');
  const message = occasion ? `${OCCASION_MESSAGE[occasion.id]} ${finance}`.trim() : finance;
  const outfit: OliverOutfit = occasion?.id === 'wedding_annual' ? 'anniversary' : season?.id ?? (occasion ? 'anniversary' : 'none');

  return {
    date: today,
    mood,
    outfit,
    season,
    occasion,
    headline: occasion ? occasion.title : HEADLINE[mood],
    message,
    reasons,
    metrics: { monthsWithData: withData.length, avgIncome, avgExpenses, cumulative, currentNet, trend },
  };
}

export const MOOD_LABEL: Record<OliverMood, string> = {
  joy: 'Alegre',
  calm_proud: 'Tranquilo',
  curious: 'Curioso',
  sad: 'Preocupado',
  angry: 'Bravo',
  celebrate: 'Comemorando',
};

export const OUTFIT_LABEL: Record<OliverOutfit, string> = {
  none: 'Sem fantasia',
  christmas: 'Natal',
  newyear: 'Ano Novo',
  carnival: 'Carnaval',
  easter: 'Páscoa',
  valentines: 'Dia dos Namorados',
  saojoao: 'São João',
  halloween: 'Halloween',
  anniversary: 'Aniversário do casal',
};
