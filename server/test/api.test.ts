import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { DatabaseSync } from 'node:sqlite';
import { MIGRATIONS, migrate, openDatabase } from '../src/db.ts';
import { createRepository } from '../src/repository.ts';
import { createApp } from '../src/app.ts';
import { installmentsForMonth, scopeState, summarizeMonth } from '../../shared/finance.ts';
import { buildSeedState } from '../../shared/seed.ts';
import type { FinanceState } from '../../shared/types.ts';
import { readFileSync, existsSync } from 'node:fs';
import { GLOBO_NOV_2026 } from '../../shared/seed.ts';

let server: Server;
let base = '';

async function api(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, headers: res.headers, json: text ? JSON.parse(text) : undefined };
}
const state = async () => (await api('GET', '/api/state')).json as FinanceState;

before(async () => {
  const repo = createRepository(openDatabase(':memory:'));
  server = createServer(createApp(repo, { corsOrigins: ['https://app.exemplo.com'] }));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => server.close());

describe('API Fintrack', () => {
  test('começa vazio, com configuração padrão do casal', async () => {
    const s = await state();
    assert.equal(s.version, 4);
    assert.deepEqual(s.settings, { userName: 'Kassia', spouseName: 'Micaela', userSharePercent: 50, datingDay: 16, weddingDay: 29, weddingMonth: 7, weddingYear: null });
    assert.equal(s.incomes.length + s.transactions.length + s.benefitWallets.length, 0);
  });

  test('valida payloads (422 com campos)', async () => {
    const { status, json } = await api('POST', '/api/incomes', { description: '', amount: -5, category: 'xyz', date: '2026-13-01', kind: 'ABC' });
    assert.equal(status, 422);
    for (const f of ['description', 'amount', 'category', 'date', 'kind']) assert.ok(json.fields[f], f);
  });

  test('configurações do casal', async () => {
    const { json } = await api('PUT', '/api/settings', { userName: 'Ana', spouseName: 'Carla', userSharePercent: 50, datingDay: 16, weddingDay: 29, weddingMonth: 7, weddingYear: 2024 });
    assert.equal(json.spouseName, 'Carla');
    assert.equal(json.weddingYear, 2024);
  });

  test('receitas CLT e PJ/NF com titular', async () => {
    const { status, json } = await api('POST', '/api/incomes', {
      description: 'Consultoria', amount: 2500, kind: 'PJ_NF', owner: 'SPOUSE', category: 'freelance',
      date: '2026-12-01', isRecurring: false, nfNumber: '1042', issueDate: '2026-11-25',
    });
    assert.equal(status, 201);
    assert.equal(json.nfNumber, '1042');
    assert.equal(json.issueDate, '2026-11-25');
    await api('POST', '/api/incomes', { description: 'Salário', amount: 8000, kind: 'CLT', owner: 'USER', category: 'salary', date: '2026-12-01', isRecurring: true });
    await api('POST', '/api/incomes', { description: 'Salário', amount: 4000, kind: 'CLT', owner: 'SPOUSE', category: 'salary', date: '2026-12-01', isRecurring: true });
    const summary = (await api('GET', '/api/summary?month=2026-12')).json;
    assert.deepEqual(summary.incomeByKind, { CLT: 12000, PJ_NF: 2500, OTHER: 0 });
  });

  test('carteiras VA/VR: crédito mensal automático, gastos e saldo', async () => {
    const { json: va } = await api('POST', '/api/benefit-wallets', { owner: 'USER', kind: 'VA', name: 'VA Ana', monthlyCredit: 900, creditDay: 1, startMonth: '2026-11' });
    await api('POST', '/api/benefit-transactions', { walletId: va.id, kind: 'debit', amount: 450.3, date: '2026-12-01', description: 'Mercado', category: 'groceries' });
    const s = await state();
    const sum = summarizeMonth(s, '2026-12', '2026-12-02').benefits.find((b) => b.wallet.id === va.id)!;
    assert.equal(sum.credited, 900);
    assert.equal(sum.spent, 450.3);
    assert.equal(sum.balance, 900 * 2 - 450.3);
    const bad = await api('POST', '/api/benefit-transactions', { walletId: 'nao-existe', kind: 'debit', amount: 1, date: '2026-12-01', description: 'x', category: 'food' });
    assert.equal(bad.status, 404);
  });

  test('acerto do casal: divide o Saldo Livre (receitas recebidas − despesas pagas)', async () => {
    // Entradas recebidas: Ana 8.000 · Carla 4.000 + 2.500 (NF) = 14.500
    // Despesas pagas: aluguel 3.000 (Ana) + mercado 600 (Carla) + academia 200 (Ana, pessoal) = 3.800
    // Saldo Livre = 14.500 − 3.800 = 10.700 (5.350 para cada um)
    await api('POST', '/api/fixed-expenses', { name: 'Aluguel', amount: 3000, dueDay: 10, category: 'housing', autoRenew: true, paidBy: 'USER', shared: true, startMonth: '2026-12', paidThisMonth: true });
    await api('POST', '/api/transactions', { description: 'Mercado', amount: 600, type: 'expense', paymentMethod: 'pix', date: '2026-12-02', category: 'groceries', paidBy: 'SPOUSE', shared: true });
    await api('POST', '/api/transactions', { description: 'Academia', amount: 200, type: 'expense', paymentMethod: 'debit', date: '2026-12-02', category: 'health', paidBy: 'USER', shared: false });

    const { json: st } = await api('GET', '/api/settlement?month=2026-12');
    assert.equal(st.totalIncome, 14500);
    assert.equal(st.totalShared, 3800);
    assert.equal(st.surplus, 10700); // cada um fica com 5.350
    assert.equal(st.lines.USER.position, 4800); // 8.000 − (3.000 + 200)
    assert.equal(st.lines.SPOUSE.position, 5900); // 6.500 − 600
    assert.deepEqual(st.transfer, { from: 'SPOUSE', to: 'USER', amount: 550 });

    const { status, json: rec } = await api('POST', '/api/settlements', { month: '2026-12', fromPerson: 'SPOUSE', toPerson: 'USER', amount: 550 });
    assert.equal(status, 201);
    assert.equal(rec.amount, 550);
    const again = (await api('GET', '/api/settlement?month=2026-12')).json;
    assert.equal(again.recorded.amount, 550);
    assert.equal(again.recordedOutdated, false);
  });

  test('visão individual recorta pelo titular/pagador', async () => {
    const s = await state();
    const ana = summarizeMonth(scopeState(s, 'USER'), '2026-12', '2026-12-02');
    assert.equal(ana.incomeExpected, 8000);
    assert.equal(ana.fixedTotal, 3000);
    assert.equal(ana.variableExpenses, 200);
    assert.equal(ana.benefits.length, 1);
  });

  test('conta fixa: pagar por mês e encerrar preservando histórico', async () => {
    const { json: fx } = await api('POST', '/api/fixed-expenses', {
      name: 'Internet', amount: 120, dueDay: 15, category: 'housing', autoRenew: true, paidBy: 'SPOUSE', shared: true, startMonth: '2026-10', paidThisMonth: true,
    });
    assert.deepEqual(fx.paidMonths, ['2026-10']);
    assert.deepEqual((await api('PUT', `/api/fixed-expenses/${fx.id}/payments/2026-11`, { paid: true })).json.paidMonths, ['2026-10', '2026-11']);
    const removed = await api('DELETE', `/api/fixed-expenses/${fx.id}?fromMonth=2026-12`);
    assert.equal(removed.json.item.endMonth, '2026-11');
  });

  test('cartão + compra parcelada compartilhada: 1.200 em 6x = 200', async () => {
    const { json: card } = await api('POST', '/api/cards', {
      name: 'Nubank', last4Digits: '1234', brand: 'mastercard', colorGradient: 'from-violet-600 to-indigo-900',
      limitTotal: 5000, closingDay: 3, dueDay: 10, owner: 'USER',
    });
    const { json: created } = await api('POST', '/api/card-expenses', {
      cardId: card.id, description: 'TV', amountTotal: 1200, installmentsCount: 6, currentInstallment: 1,
      purchaseDate: '2026-12-01', category: 'shopping', shared: true,
    });
    const exp = created.expense;
    assert.equal(exp.installmentValue, 200);
    assert.equal(created.installments.length, 6);
    assert.deepEqual(created.installments.map((i: { dueMonth: string }) => i.dueMonth), ['2026-12', '2027-01', '2027-02', '2027-03', '2027-04', '2027-05']);
    const s = await state();
    assert.equal(installmentsForMonth(s, '2026-12')[0].amount, 200);
    assert.equal(installmentsForMonth(s, '2027-06').length, 0);
    const st = (await api('GET', '/api/settlement?month=2026-12')).json;
    assert.equal(st.sharedBreakdown.cards, 200);
    assert.equal(st.recordedOutdated, true); // o acerto registrado ficou desatualizado
    await api('DELETE', `/api/cards/${card.id}`);
    assert.equal((await state()).cardExpenses.length, 0);
  });

  test('CORS: origem liberada recebe cabeçalhos; preflight 204', async () => {
    const ok = await api('GET', '/api/health', undefined, { Origin: 'https://app.exemplo.com' });
    assert.equal(ok.headers.get('access-control-allow-origin'), 'https://app.exemplo.com');
    const other = await api('GET', '/api/health', undefined, { Origin: 'https://malicioso.com' });
    assert.equal(other.headers.get('access-control-allow-origin'), null);
    const pre = await fetch(base + '/api/incomes', { method: 'OPTIONS', headers: { Origin: 'https://app.exemplo.com' } });
    assert.equal(pre.status, 204);
  });

  test('export → limpar → import restaura tudo; seed é importável', async () => {
    const exported = (await api('GET', '/api/export')).json;
    assert.equal((await api('DELETE', '/api/data')).json.incomes.length, 0);
    const restored = await api('POST', '/api/import', exported);
    assert.equal(restored.status, 200);
    assert.deepEqual(restored.json, exported);
    const seeded = await api('POST', '/api/import', buildSeedState());
    assert.equal(seeded.status, 200);
    assert.equal(seeded.json.payslips.length >= 1, true);
    assert.ok(seeded.json.cardInstallments.length > 0);
    assert.ok(seeded.json.settlements.length >= 0);
  });

  test('token: protege /api exceto /api/health', async () => {
    const repo = createRepository(openDatabase(':memory:'));
    const s2 = createServer(createApp(repo, { apiToken: 'segredo' }));
    await new Promise<void>((r) => s2.listen(0, '127.0.0.1', r));
    const url = `http://127.0.0.1:${(s2.address() as AddressInfo).port}`;
    assert.equal((await fetch(url + '/api/state')).status, 401);
    assert.equal((await fetch(url + '/api/state', { headers: { Authorization: 'Bearer segredo' } })).status, 200);
    assert.equal((await fetch(url + '/api/health')).status, 200);
    s2.close();
  });

  test('migração do banco v1 (VA/VR como receitas) → carteiras e parcelas geradas', () => {
    const db = new DatabaseSync(':memory:');
    db.exec('PRAGMA foreign_keys = ON;');
    db.exec(MIGRATIONS[0] as string);
    db.exec('PRAGMA user_version = 1');
    db.exec(`INSERT INTO incomes (id, description, amount_cents, category, date, is_recurring, wallet) VALUES
      ('i1','Salário',500000,'salary','2026-11-05',1,'main'),
      ('i2','VA',90000,'benefits','2026-11-01',1,'va');
      INSERT INTO transactions (id, description, amount_cents, type, payment_method, date, category) VALUES
      ('t1','Mercado',30000,'expense','va','2026-12-01','groceries');
      INSERT INTO cards (id, name, last4, brand, color_gradient, limit_cents, closing_day, due_day) VALUES ('c1','Nu','1111','visa','x',100000,3,10);
      INSERT INTO card_expenses (id, card_id, description, amount_total_cents, installments_count, current_installment, purchase_date, category)
        VALUES ('e1','c1','TV',60000,2,1,'2026-12-01','shopping');`);
    migrate(db);
    const s = createRepository(db).getState();
    assert.equal(s.incomes.length, 1);
    assert.equal(s.incomes[0].kind, 'CLT');
    assert.equal(s.benefitWallets[0].monthlyCredit, 900);
    assert.equal(s.benefitTransactions[0].amount, 300);
    assert.equal(s.transactions.length, 0);
    assert.deepEqual(s.cardInstallments.map((i) => [i.number, i.amount, i.dueMonth]), [[1, 300, '2026-12'], [2, 300, '2027-01']]);
  });

  test('parcelamento 600 em 2x: 1/2 em dez, 2/2 em jan; editar e excluir parcela', async () => {
    const { json: card } = await api('POST', '/api/cards', {
      name: 'Itaú', last4Digits: '9999', brand: 'visa', colorGradient: 'from-zinc-700 to-black', limitTotal: 3000, closingDay: 25, dueDay: 5, owner: 'SPOUSE',
    });
    const { json: c } = await api('POST', '/api/card-expenses', {
      cardId: card.id, description: 'Presentes', amountTotal: 600, installmentsCount: 2, currentInstallment: 1,
      purchaseDate: '2026-12-01', category: 'shopping', shared: true, firstDueMonth: '2026-12',
    });
    assert.deepEqual(c.installments.map((i: { number: number; amount: number; dueMonth: string }) => [i.number, i.amount, i.dueMonth]), [[1, 300, '2026-12'], [2, 300, '2027-01']]);
    const jan = installmentsForMonth(await state(), '2027-01').filter((i) => i.expense.id === c.expense.id);
    assert.equal(jan[0].installmentNumber, 2);
    const edited = await api('PUT', `/api/card-installments/${c.installments[1].id}`, { amount: 310 });
    assert.equal(edited.json.amount, 310);
    const del = await api('DELETE', `/api/card-installments/${c.installments[1].id}`);
    assert.equal(del.json.expenseRemoved, false);
    const del2 = await api('DELETE', `/api/card-installments/${c.installments[0].id}`);
    assert.equal(del2.json.expenseRemoved, true);
    await api('DELETE', `/api/cards/${card.id}`);
  });

  test('folha: holerite Globo nov/2026 com descontos discriminados → líquido na receita', async () => {
    await api('DELETE', '/api/data');
    const { status, json: ps } = await api('POST', '/api/payslips', GLOBO_NOV_2026);
    assert.equal(status, 201);
    assert.equal(ps.items.filter((i: { type: string }) => i.type === 'deduction').length, 7);
    const s = await state();
    const nov = summarizeMonth(scopeState(s, 'USER'), '2026-11', '2026-12-02');
    assert.equal(nov.incomeByKind.CLT, 3934.23);
    const dec = summarizeMonth(scopeState(s, 'USER'), '2026-12', '2026-12-02');
    assert.equal(dec.incomeByKind.CLT, 3934.23); // líquido projetado a partir do último holerite
    assert.equal(dec.incomeExpected, 3934.23);
    const upd = await api('PUT', `/api/payslips/${ps.id}`, { ...GLOBO_NOV_2026, baseSalary: 5200 });
    assert.equal(upd.json.baseSalary, 5200);
    assert.equal(upd.json.items.length, 8);
    await api('DELETE', `/api/payslips/${ps.id}`);
  });

  test('leitor de holerite (texto colado do PDF)', async () => {
    for (const f of ['/home/claude/in/layout.txt', '/home/claude/in/raw.txt']) {
      if (!existsSync(f)) continue;
      const { status, json } = await api('POST', '/api/payslips/parse', { text: readFileSync(f, 'utf8') });
      assert.equal(status, 200);
      assert.deepEqual(json.warnings, []);
      assert.equal(json.documentTotals.net, 3934.23);
      assert.equal(json.draft.paymentDate, '2026-11-30');
      assert.equal(json.draft.role, '8083-DESENVOLVEDOR I');
      assert.equal(json.draft.items.length, 8);
    }
    assert.equal((await api('POST', '/api/payslips/parse', { text: 'x' })).status, 422);
  });

  test('Oliver: datas do casal, festividades e histórico', async () => {
    await api('PUT', '/api/settings', { userName: 'Kassia', spouseName: 'Micaela', userSharePercent: 50, datingDay: 16, weddingDay: 29, weddingMonth: 7, weddingYear: 2024 });
    const xmas = (await api('GET', '/api/oliver?date=2026-12-16')).json;
    assert.equal(xmas.outfit, 'christmas');
    assert.equal(xmas.occasion.id, 'dating_monthly');
    const anniv = (await api('GET', '/api/oliver?date=2027-07-29')).json;
    assert.equal(anniv.occasion.id, 'wedding_annual');
    assert.equal(anniv.occasion.years, 3);
    assert.equal(anniv.outfit, 'anniversary');
    assert.equal((await api('GET', '/api/oliver?date=2027-02-28')).json.occasion.id, 'wedding_monthly');
    assert.equal((await api('GET', '/api/oliver?date=2028-02-28')).json.occasion, null);
    assert.equal((await api('GET', '/api/oliver?date=2027-13-01')).status, 422);
    await api('POST', '/api/payslips', GLOBO_NOV_2026);
    const hist = (await api('GET', '/api/history')).json;
    assert.equal(hist[0].month, '2026-11');
    assert.equal(hist[0].income, 3934.23);
  });

  test('acerto: centavo ímpar fecha igual dos dois lados', async () => {
    await api('DELETE', '/api/data');
    await api('POST', '/api/incomes', { description: 'Salário', amount: 3934.23, kind: 'CLT', owner: 'USER', category: 'salary', date: '2026-12-01', isRecurring: false });
    await api('POST', '/api/transactions', { description: 'Mercado', amount: 300, type: 'expense', paymentMethod: 'pix', date: '2026-12-02', category: 'groceries', paidBy: 'USER', shared: true });
    const st = (await api('GET', '/api/settlement?month=2026-12')).json;
    assert.equal(st.lines.USER.difference, -st.lines.SPOUSE.difference);
    assert.equal(Math.round((st.lines.USER.target + st.lines.SPOUSE.target) * 100), Math.round(st.surplus * 100));
    assert.deepEqual(st.transfer, { from: 'USER', to: 'SPOUSE', amount: st.lines.USER.difference });
  });

  test('dashboard do app Android: mês calculado no servidor', async () => {
    await api('DELETE', '/api/data');
    await api('POST', '/api/payslips', GLOBO_NOV_2026);
    const card = (await api('POST', '/api/cards', { name: 'Nubank', last4Digits: '1234', brand: 'mastercard', colorGradient: 'from-violet-600 via-purple-700 to-indigo-900', limitTotal: 5000, closingDay: 3, dueDay: 10, owner: 'USER' })).json;
    await api('POST', '/api/card-expenses', { cardId: card.id, description: 'Presentes', amountTotal: 600, installmentsCount: 2, currentInstallment: 1, purchaseDate: '2026-11-20', category: 'shopping', shared: true });
    const dez = (await api('GET', '/api/dashboard?month=2026-12&scope=COUPLE')).json;
    assert.equal(dez.month, '2026-12');
    assert.equal(dez.invoices[0].total, 300);
    assert.equal(dez.invoices[0].items[0].installmentNumber, 1);
    assert.equal(dez.payslips[0].totals.net, 3934.23);
    assert.ok(dez.incomes.some((i: { projected?: boolean }) => i.projected));
    assert.ok(dez.oliver.mood);
    assert.ok(Array.isArray(dez.dailyFlow) && dez.dailyFlow.length === 31);
    const nov = (await api('GET', '/api/dashboard?month=2026-11&scope=USER')).json;
    assert.equal(nov.summary.incomeExpected, 3934.23);
    assert.equal((await api('GET', '/api/dashboard?month=2026-13')).status, 422);
  });

  test('rotas desconhecidas e métodos errados', async () => {
    assert.equal((await api('GET', '/api/nada')).status, 404);
    assert.equal((await api('PATCH', '/api/incomes/x')).status, 405);
  });
});

/* ------------------------------------------------------------------ */
/* Entrada do app por e-mail e senha                                    */
/* ------------------------------------------------------------------ */

describe('login do app', () => {
  const SENHA = 'senha-de-teste-123';
  let app: Server;
  let appBase = '';
  let db: DatabaseSync;

  const call = async (method: string, path: string, body?: unknown, token?: string) => {
    const res = await fetch(appBase + path, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, json: text ? JSON.parse(text) : undefined };
  };

  before(async () => {
    db = openDatabase(':memory:');
    const repo = createRepository(db);
    repo.upsertUser({ email: 'ela@exemplo.com', password: SENHA, person: 'SPOUSE', name: 'Micaela' });
    repo.upsertUser({ email: 'ele@exemplo.com', password: SENHA, person: 'USER', name: 'Rafael' });
    app = createServer(createApp(repo));
    await new Promise<void>((r) => app.listen(0, '127.0.0.1', r));
    appBase = `http://127.0.0.1:${(app.address() as AddressInfo).port}`;
  });
  after(() => app.close());

  test('com contas cadastradas, os dados ficam fechados sem sessão', async () => {
    assert.equal((await call('GET', '/api/state')).status, 401);
    assert.equal((await call('GET', '/api/dashboard?month=2026-12')).status, 401);
  });

  test('senha errada não entra', async () => {
    const { status, json } = await call('POST', '/api/auth/login', { email: 'ele@exemplo.com', password: 'chute' });
    assert.equal(status, 401);
    assert.match(json.error, /não conferem/);
  });

  test('e-mail não cadastrado não entra', async () => {
    assert.equal((await call('POST', '/api/auth/login', { email: 'outro@exemplo.com', password: SENHA })).status, 401);
  });

  test('cada um entra com o seu e-mail e vê os dados do casal', async () => {
    const ela = await call('POST', '/api/auth/login', { email: 'ELA@exemplo.com', password: SENHA });
    assert.equal(ela.status, 200);
    assert.equal(ela.json.user.person, 'SPOUSE');
    assert.equal(ela.json.token.length, 64);
    assert.equal((await call('GET', '/api/auth/me', undefined, ela.json.token)).json.email, 'ela@exemplo.com');
    assert.equal((await call('GET', '/api/state', undefined, ela.json.token)).status, 200);
    assert.equal((await call('GET', '/api/dashboard?month=2026-12&scope=SPOUSE', undefined, ela.json.token)).status, 200);
  });

  test('sair derruba a sessão', async () => {
    const { json } = await call('POST', '/api/auth/login', { email: 'ele@exemplo.com', password: SENHA });
    assert.equal((await call('POST', '/api/auth/logout', {}, json.token)).status, 200);
    assert.equal((await call('GET', '/api/state', undefined, json.token)).status, 401);
  });

  test('trocar a senha no servidor derruba as sessões antigas', async () => {
    const repo = createRepository(db);
    const { json } = await call('POST', '/api/auth/login', { email: 'ele@exemplo.com', password: SENHA });
    repo.upsertUser({ email: 'ele@exemplo.com', password: 'outra-senha-456', person: 'USER', name: 'Rafael' });
    assert.equal((await call('GET', '/api/state', undefined, json.token)).status, 401);
    assert.equal((await call('POST', '/api/auth/login', { email: 'ele@exemplo.com', password: 'outra-senha-456' })).status, 200);
  });

  test('o banco guarda só o hash, nunca a senha', () => {
    const row = db.prepare('SELECT password_hash FROM users WHERE email = ?').get('ela@exemplo.com') as { password_hash: string };
    assert.ok(row.password_hash.startsWith('scrypt$'));
    assert.ok(!row.password_hash.includes(SENHA));
    assert.ok((db.prepare('SELECT COUNT(*) AS n FROM sessions').get() as { n: number }).n >= 1);
  });
});
