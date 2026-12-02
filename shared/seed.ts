import { addMonths, currentMonthKey, dateInMonth, todayISO } from './format.ts';
import { firstDueMonth, generateInstallments, settlementForMonth, splitInstallments } from './finance.ts';
import type {
  BenefitTransaction,
  BenefitWallet,
  CardExpenseRecord,
  CreditCardRecord,
  FinanceState,
  FixedExpenseRecord,
  IncomeRecord,
  MonthKey,
  Payslip,
  PayslipItem,
  Person,
  Transaction,
} from './types.ts';

/** Rubricas do demonstrativo Globo de NOVEMBRO/2026 (Pagamento disponível em 30/11/2026). */
export const GLOBO_NOV_2026_ITEMS: PayslipItem[] = [
  { code: '5', description: 'SALARIO', type: 'earning', amount: 5150, quantity: null },
  { code: '7020', description: 'INSS MES', type: 'deduction', amount: 522.5, quantity: null },
  { code: '7050', description: 'IRRF MES', type: 'deduction', amount: 53.72, quantity: null },
  { code: '7070', description: 'COPARTICIPACAO SEGURO VIDA', type: 'deduction', amount: 14.25, quantity: null },
  { code: '7480', description: 'COPARTICIPACAO ASSIST.MEDICA', type: 'deduction', amount: 257.5, quantity: null },
  { code: '7820', description: 'COPARTICIPACAO AUX ALIMENTACAO', type: 'deduction', amount: 82.08, quantity: null },
  { code: '7830', description: 'COPARTICIPACAO AUX REFEICAO', type: 'deduction', amount: 9.12, quantity: null },
  { code: '7870', description: 'ASSISTENCIA ODONTOLOGICA ODONTOPREV', type: 'deduction', amount: 276.6, quantity: null },
];

export const GLOBO_NOV_2026: Omit<Payslip, 'id'> = {
  owner: 'USER',
  employer: 'GLOBO COMUNICAÇÃO E PARTICIPAÇÕES S/A',
  role: '8083-DESENVOLVEDOR I',
  competence: '2026-11',
  paymentDate: '2026-11-30',
  baseSalary: 5150,
  fgtsBase: 5150,
  fgtsMonth: 412,
  irrfBase: 4542.8,
  projectForward: true,
  notes: null,
  items: GLOBO_NOV_2026_ITEMS,
};

/**
 * Dados de exemplo realistas em BRL para um casal, ancorados no mês atual
 * (cobrem os 2 meses anteriores + o corrente). Usado por `npm run seed` e pelo
 * botão "Carregar exemplo" nas configurações. O app em si começa vazio.
 * Inclui o demonstrativo Globo de novembro/2026.
 */
export function buildSeedState(): FinanceState {
  const current = currentMonthKey();
  const today = todayISO();
  const todayDay = Number(today.slice(8, 10));
  const m = (offset: number): MonthKey => addMonths(current, offset);
  const d = (offset: number, day: number) => dateInMonth(m(offset), day);

  const incomes: IncomeRecord[] = [
    { id: 'inc_carla_clt', description: 'Salário — Hospital Santa Luzia', amount: 4800, kind: 'CLT', owner: 'SPOUSE', category: 'salary', date: d(-2, 6), isRecurring: true },
    { id: 'inc_carla_nf1018', description: 'Consultoria — Studio Pilates', amount: 1800, kind: 'PJ_NF', owner: 'SPOUSE', category: 'freelance', date: d(-1, 8), isRecurring: false, nfNumber: '1018', issueDate: d(-2, 28) },
    { id: 'inc_carla_nf1042', description: 'Consultoria — Clínica Bem Viver', amount: 2500, kind: 'PJ_NF', owner: 'SPOUSE', category: 'freelance', date: d(0, 10), isRecurring: false, nfNumber: '1042', issueDate: d(-1, 25) },
    { id: 'inc_garagem', description: 'Aluguel da vaga de garagem', amount: 250, kind: 'OTHER', owner: 'JOINT', category: 'other', date: d(-2, 15), isRecurring: true },
  ];

  const benefitWallets: BenefitWallet[] = [
    { id: 'wallet_ana_va', owner: 'USER', kind: 'VA', name: 'VA', monthlyCredit: 900, creditDay: 1, startMonth: m(-2) },
    { id: 'wallet_ana_vr', owner: 'USER', kind: 'VR', name: 'VR', monthlyCredit: 660, creditDay: 1, startMonth: m(-2) },
    { id: 'wallet_carla_va', owner: 'SPOUSE', kind: 'VA', name: 'VA da esposa', monthlyCredit: 750, creditDay: 1, startMonth: m(-2) },
  ];

  const bt = (id: string, walletId: string, amount: number, date: string, description: string, category: BenefitTransaction['category']): BenefitTransaction => ({
    id, walletId, kind: 'debit', amount, date, description, category,
  });
  const benefitTransactions: BenefitTransaction[] = [
    bt('bt_01', 'wallet_ana_va', 612.4, d(-2, 4), 'Mercado — compra do mês', 'groceries'),
    bt('bt_02', 'wallet_ana_vr', 31.9, d(-2, 9), 'Almoço', 'food'),
    bt('bt_03', 'wallet_ana_vr', 480, d(-2, 28), 'Almoços do mês', 'food'),
    bt('bt_04', 'wallet_carla_va', 698.15, d(-2, 6), 'Mercado — Assaí', 'groceries'),
    bt('bt_05', 'wallet_ana_va', 655.3, d(-1, 3), 'Mercado — compra do mês', 'groceries'),
    bt('bt_06', 'wallet_ana_vr', 512.6, d(-1, 27), 'Almoços do mês', 'food'),
    bt('bt_07', 'wallet_carla_va', 702.8, d(-1, 5), 'Mercado — Assaí', 'groceries'),
    bt('bt_08', 'wallet_ana_va', 238.9, d(0, Math.max(1, Math.min(todayDay, 2))), 'Hortifruti', 'groceries'),
  ];

  const fixedBase: Array<Omit<FixedExpenseRecord, 'paidMonths' | 'startMonth'>> = [
    { id: 'fx_aluguel', name: 'Aluguel', amount: 2600, dueDay: 10, category: 'housing', autoRenew: true, paidBy: 'USER', shared: true },
    { id: 'fx_condominio', name: 'Condomínio', amount: 520, dueDay: 10, category: 'housing', autoRenew: true, paidBy: 'USER', shared: true },
    { id: 'fx_saude', name: 'Plano de saúde (casal)', amount: 980, dueDay: 5, category: 'health', autoRenew: true, paidBy: 'USER', shared: true },
    { id: 'fx_energia', name: 'Energia elétrica', amount: 238.4, dueDay: 12, category: 'housing', autoRenew: true, paidBy: 'SPOUSE', shared: true },
    { id: 'fx_internet', name: 'Internet fibra', amount: 119.9, dueDay: 15, category: 'housing', autoRenew: true, paidBy: 'SPOUSE', shared: true },
    { id: 'fx_streaming', name: 'Streaming', amount: 55.9, dueDay: 20, category: 'subscriptions', autoRenew: true, paidBy: 'SPOUSE', shared: true },
    { id: 'fx_academia', name: 'Academia', amount: 129.9, dueDay: 8, category: 'health', autoRenew: true, paidBy: 'USER', shared: false },
    { id: 'fx_ingles', name: 'Curso de inglês', amount: 390, dueDay: 20, category: 'education', autoRenew: true, paidBy: 'SPOUSE', shared: false },
  ];
  const fixedExpenses: FixedExpenseRecord[] = fixedBase.map((fx) => ({
    ...fx,
    startMonth: m(-2),
    paidMonths: [m(-2), m(-1), ...(fx.dueDay < todayDay ? [m(0)] : [])],
  }));

  const cards: CreditCardRecord[] = [
    { id: 'card_ana', name: 'Nubank', last4Digits: '4821', brand: 'mastercard', colorGradient: 'from-violet-600 via-purple-700 to-indigo-900', limitTotal: 12000, closingDay: 3, dueDay: 10, owner: 'USER' },
    { id: 'card_carla', name: 'Itaú', last4Digits: '0937', brand: 'visa', colorGradient: 'from-orange-500 via-orange-600 to-amber-800', limitTotal: 9000, closingDay: 25, dueDay: 5, owner: 'SPOUSE' },
  ];
  const purchase = (
    id: string, cardId: string, description: string, amountTotal: number, installmentsCount: number,
    purchaseDate: string, category: CardExpenseRecord['category'], shared: boolean,
  ): CardExpenseRecord => ({
    id, cardId, description, amountTotal, installmentsCount, currentInstallment: 1,
    installmentValue: splitInstallments(amountTotal, installmentsCount).base, purchaseDate, category, shared,
    firstDueMonth: firstDueMonth(cards.find((c) => c.id === cardId)!, purchaseDate),
  });
  const cardExpenses: CardExpenseRecord[] = [
    purchase('ce_geladeira', 'card_ana', 'Geladeira Frost Free', 4200, 10, d(-2, 14), 'shopping', true),
    purchase('ce_passagens', 'card_carla', 'Passagens — Florianópolis', 1680, 6, d(-1, 8), 'leisure', true),
    purchase('ce_tenis', 'card_carla', 'Tênis de corrida', 599.9, 3, d(-1, 16), 'shopping', false),
    purchase('ce_farmacia', 'card_ana', 'Drogasil', 142.8, 1, d(-1, 20), 'health', false),
    purchase('ce_jantar', 'card_carla', 'Jantar de aniversário', 236.5, 1, d(-1, 12), 'food', true),
    purchase('ce_presentes', 'card_ana', 'Presentes de Natal', 600, 2, d(0, 1), 'shopping', true),
  ];
  const cardInstallments = cardExpenses.flatMap((e) => generateInstallments(e, (n) => `${e.id}_p${n}`));

  // Holerite real de novembro/2026 + o mesmo modelo no mês anterior (exemplo), para haver histórico.
  const payslips: Payslip[] = [
    { ...GLOBO_NOV_2026, id: 'ps_globo_2026_11' },
    ...(GLOBO_NOV_2026.competence !== m(-2)
      ? [{ ...GLOBO_NOV_2026, id: 'ps_globo_prev', competence: m(-2), paymentDate: dateInMonth(m(-2), 30), notes: 'Exemplo (mesmas rubricas de novembro/2026)' }]
      : []),
  ];

  const tx = (
    id: string, description: string, amount: number, paymentMethod: Transaction['paymentMethod'], date: string,
    category: Transaction['category'], paidBy: Person, shared: boolean,
  ): Transaction => ({ id, description, amount, type: 'expense', paymentMethod, date, category, paidBy, shared });
  const transactions: Transaction[] = [
    tx('tx_01', 'Feira', 96.5, 'pix', d(-2, 7), 'groceries', 'SPOUSE', true),
    tx('tx_02', 'Combustível', 220, 'debit', d(-2, 12), 'transport', 'USER', true),
    tx('tx_03', 'Uber', 38.9, 'pix', d(-2, 18), 'transport', 'USER', false),
    tx('tx_04', 'Presente — sobrinha', 150, 'pix', d(-1, 9), 'shopping', 'SPOUSE', false),
    tx('tx_05', 'Combustível', 235.4, 'debit', d(-1, 14), 'transport', 'USER', true),
    tx('tx_06', 'Pizzaria', 112, 'pix', d(-1, 22), 'food', 'SPOUSE', true),
    tx('tx_07', 'Padaria', 23.4, 'cash', d(0, Math.max(1, Math.min(todayDay, 2))), 'food', 'USER', true),
  ];

  const state: FinanceState = {
    version: 4,
    settings: { userName: 'Kassia', spouseName: 'Micaela', userSharePercent: 50, datingDay: 16, weddingDay: 29, weddingMonth: 7, weddingYear: null },
    incomes,
    transactions,
    fixedExpenses,
    cards,
    cardExpenses,
    benefitWallets,
    benefitTransactions,
    settlements: [],
    cardInstallments,
    payslips,
  };

  // Mês retrasado já acertado via Pix.
  const past = settlementForMonth(state, m(-2), today);
  if (past.transfer) {
    state.settlements.push({
      id: 'st_seed',
      month: m(-2),
      fromPerson: past.transfer.from,
      toPerson: past.transfer.to,
      amount: past.transfer.amount,
      note: 'Pix enviado',
      settledAt: `${d(-1, 2)}T20:15:00.000Z`,
    });
  }
  return state;
}
