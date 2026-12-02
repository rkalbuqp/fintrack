import type { IncomingMessage, ServerResponse } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { currentMonthKey, todayISO } from '../../shared/format.ts';
import { scopeState, settlementForMonth, summarizeMonth } from '../../shared/finance.ts';
import { monthlyHistory, oliverState } from '../../shared/oliver.ts';
import { parsePayslipText } from '../../shared/payslipParser.ts';
import { buildDashboard } from '../../shared/dashboard.ts';
import type { Scope } from '../../shared/types.ts';
import {
  ValidationError,
  parseBackup,
  parseBenefitTransaction,
  parseBenefitWallet,
  parseCard,
  parseCardExpense,
  parseFixedExpense,
  parseIncome,
  parseInstallmentPatch,
  parseLogin,
  parseMonth,
  parsePayslip,
  parseSettings,
  parseSettlement,
  parseTransaction,
} from '../../shared/validation.ts';
import { NotFoundError, type AuthUser, type Repository } from './repository.ts';

/* ------------------------------------------------------------------ */
/* Roteador mínimo                                                      */
/* ------------------------------------------------------------------ */

interface Ctx {
  params: Record<string, string>;
  query: URLSearchParams;
  body: unknown;
  /** Conta da sessão enviada pelo app (login por e-mail e senha). */
  user?: AuthUser;
  /** Token que autenticou esta requisição (sessão ou API_TOKEN). */
  token?: string;
}
type Handler = (ctx: Ctx) => unknown;
interface Route {
  method: string;
  pattern: RegExp;
  keys: string[];
  handler: Handler;
}

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function compile(path: string) {
  const keys: string[] = [];
  const source = path.replace(/:([a-zA-Z]+)/g, (_, key: string) => {
    keys.push(key);
    return '([^/]+)';
  });
  return { pattern: new RegExp(`^${source}/?$`), keys };
}

const MAX_BODY = 5 * 1024 * 1024; // 5 MB (import de backup)

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY) throw new HttpError(413, 'Corpo da requisição muito grande');
    chunks.push(chunk as Buffer);
  }
  if (size === 0) return undefined;
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'JSON inválido');
  }
}

function send(res: ServerResponse, status: number, payload: unknown, headers: Record<string, string> = {}) {
  const body = payload === undefined ? '' : JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  });
  res.end(body);
}

/* ------------------------------------------------------------------ */
/* Arquivos estáticos (build do frontend)                               */
/* ------------------------------------------------------------------ */

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
};

function serveStatic(staticDir: string, pathname: string, res: ServerResponse): boolean {
  if (!existsSync(staticDir)) return false;
  const root = resolve(staticDir);
  let file = normalize(join(root, decodeURIComponent(pathname)));
  if (!file.startsWith(root)) return false;
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(root, 'index.html'); // fallback SPA
  if (!existsSync(file)) return false;
  const isAsset = file.includes(`${join(root, 'assets')}`);
  res.writeHead(200, {
    'Content-Type': MIME[extname(file)] ?? 'application/octet-stream',
    'Cache-Control': isAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  res.end(readFileSync(file));
  return true;
}

/* ------------------------------------------------------------------ */
/* Aplicação                                                            */
/* ------------------------------------------------------------------ */

export interface AppOptions {
  /** Se definido, exige `Authorization: Bearer <token>` em /api. */
  apiToken?: string;
  /** Pasta do build do frontend (web/dist) servida fora de /api. */
  staticDir?: string;
  /** Origens liberadas no CORS (ex.: ["https://meuapp.com"]); "*" libera todas. */
  corsOrigins?: string[];
  /** Informações exibidas em /api/info (tela de configurações). */
  info?: { databaseFile: string; startedAt: string };
}

export function createApp(repo: Repository, options: AppOptions = {}) {
  const routes: Route[] = [];
  const on = (method: string, path: string, handler: Handler) => routes.push({ method, ...compile(path), handler });
  const fromMonth = (q: URLSearchParams) => (q.get('fromMonth') ? parseMonth(q.get('fromMonth'), 'fromMonth') : null);

  const monthOf = (q: URLSearchParams) => (q.get('month') ? parseMonth(q.get('month')) : currentMonthKey());
  const scopeOf = (q: URLSearchParams): Scope => {
    const v = (q.get('scope') ?? 'COUPLE').toUpperCase();
    if (v !== 'USER' && v !== 'SPOUSE' && v !== 'COUPLE') throw new ValidationError({ scope: 'USER, SPOUSE ou COUPLE' });
    return v;
  };

  on('GET', '/api/health', () => ({ ok: true, time: new Date().toISOString() }));
  on('GET', '/api/info', () => ({
    ok: true,
    node: process.version,
    database: options.info?.databaseFile ?? null,
    startedAt: options.info?.startedAt ?? null,
    authRequired: Boolean(options.apiToken) || repo.countUsers() > 0,
    ...repo.stats(),
  }));

  /* ---------- entrada do app: e-mail e senha ---------- */

  const publicUser = (u: AuthUser) => ({ email: u.email, person: u.person, name: u.name });

  on('POST', '/api/auth/login', ({ body }) => {
    const { email, password } = parseLogin(body);
    if (repo.countUsers() === 0) {
      throw new HttpError(503, 'O servidor ainda não tem contas. Configure USER_EMAIL e USER_PASSWORD nas variáveis do deploy.');
    }
    const user = repo.loginUser(email, password);
    if (!user) throw new HttpError(401, 'E-mail ou senha não conferem');
    return { token: repo.createSession(user.id), user: publicUser(user) };
  });
  on('GET', '/api/auth/me', ({ user }) => {
    if (!user) throw new HttpError(401, 'Sessão inválida');
    return publicUser(user);
  });
  on('POST', '/api/auth/logout', ({ user, token }) => {
    if (user && token) repo.removeSession(token);
    return { ok: true };
  });
  on('GET', '/api/state', () => repo.getState());
  on('GET', '/api/summary', ({ query }) => summarizeMonth(scopeState(repo.getState(), scopeOf(query)), monthOf(query), todayISO()));
  on('GET', '/api/dashboard', ({ query }) => buildDashboard(repo.getState(), monthOf(query), scopeOf(query), todayISO()));
  on('GET', '/api/history', ({ query }) => monthlyHistory(scopeState(repo.getState(), scopeOf(query)), todayISO()));
  on('GET', '/api/oliver', ({ query }) => {
    const date = query.get('date');
    if (date && !/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(date)) throw new ValidationError({ date: 'data no formato AAAA-MM-DD' });
    return oliverState(repo.getState(), date ?? todayISO());
  });

  on('GET', '/api/payslips', () => repo.listPayslips());
  on('POST', '/api/payslips/parse', ({ body }) => {
    const text = (body as { text?: unknown } | undefined)?.text;
    if (typeof text !== 'string' || text.trim().length < 20) throw new ValidationError({ text: 'cole o texto do holerite' });
    return parsePayslipText(text);
  });
  on('POST', '/api/payslips', ({ body }) => repo.createPayslip(parsePayslip(body)));
  on('GET', '/api/payslips/:id', ({ params }) => repo.getPayslip(params.id));
  on('PUT', '/api/payslips/:id', ({ params, body }) => repo.updatePayslip(params.id, parsePayslip(body)));
  on('DELETE', '/api/payslips/:id', ({ params }) => repo.removePayslip(params.id));

  on('GET', '/api/card-expenses/:id/installments', ({ params }) => repo.listInstallments(params.id));
  on('PUT', '/api/card-installments/:id', ({ params, body }) => repo.updateInstallment(params.id, parseInstallmentPatch(body).amount));
  on('DELETE', '/api/card-installments/:id', ({ params }) => repo.removeInstallment(params.id));

  on('GET', '/api/settlement', ({ query }) => settlementForMonth(repo.getState(), monthOf(query), todayISO()));
  on('POST', '/api/settlements', ({ body }) => repo.recordSettlement(parseSettlement(body)));
  on('DELETE', '/api/settlements/:month', ({ params }) => repo.removeSettlement(parseMonth(params.month)));

  on('GET', '/api/settings', () => repo.getSettings());
  on('PUT', '/api/settings', ({ body }) => repo.updateSettings(parseSettings(body)));

  on('POST', '/api/benefit-wallets', ({ body }) => repo.createWallet(parseBenefitWallet(body)));
  on('PUT', '/api/benefit-wallets/:id', ({ params, body }) => repo.updateWallet(params.id, parseBenefitWallet(body)));
  on('DELETE', '/api/benefit-wallets/:id', ({ params, query }) => repo.removeWallet(params.id, fromMonth(query)));
  on('POST', '/api/benefit-transactions', ({ body }) => repo.createBenefitTx(parseBenefitTransaction(body)));
  on('PUT', '/api/benefit-transactions/:id', ({ params, body }) => repo.updateBenefitTx(params.id, parseBenefitTransaction(body)));
  on('DELETE', '/api/benefit-transactions/:id', ({ params }) => repo.removeBenefitTx(params.id));

  on('POST', '/api/incomes', ({ body }) => repo.createIncome(parseIncome(body)));
  on('PUT', '/api/incomes/:id', ({ params, body }) => repo.updateIncome(params.id, parseIncome(body)));
  on('DELETE', '/api/incomes/:id', ({ params, query }) => repo.removeIncome(params.id, fromMonth(query)));

  on('POST', '/api/transactions', ({ body }) => repo.createTransaction(parseTransaction(body)));
  on('PUT', '/api/transactions/:id', ({ params, body }) => repo.updateTransaction(params.id, parseTransaction(body)));
  on('DELETE', '/api/transactions/:id', ({ params }) => repo.removeTransaction(params.id));

  on('POST', '/api/fixed-expenses', ({ body }) => repo.createFixed(parseFixedExpense(body)));
  on('PUT', '/api/fixed-expenses/:id', ({ params, body }) => repo.updateFixed(params.id, parseFixedExpense(body)));
  on('DELETE', '/api/fixed-expenses/:id', ({ params, query }) => repo.removeFixed(params.id, fromMonth(query)));
  on('PUT', '/api/fixed-expenses/:id/payments/:month', ({ params, body }) => {
    const paid = (body as { paid?: unknown } | undefined)?.paid;
    if (typeof paid !== 'boolean') throw new ValidationError({ paid: 'deve ser verdadeiro/falso' });
    return repo.setFixedPaid(params.id, parseMonth(params.month), paid);
  });

  on('POST', '/api/cards', ({ body }) => repo.createCard(parseCard(body)));
  on('PUT', '/api/cards/:id', ({ params, body }) => repo.updateCard(params.id, parseCard(body)));
  on('DELETE', '/api/cards/:id', ({ params }) => repo.removeCard(params.id));

  on('POST', '/api/card-expenses', ({ body }) => repo.createCardExpense(parseCardExpense(body)));
  on('PUT', '/api/card-expenses/:id', ({ params, body }) => repo.updateCardExpense(params.id, parseCardExpense(body)));
  on('DELETE', '/api/card-expenses/:id', ({ params }) => repo.removeCardExpense(params.id));

  on('GET', '/api/export', () => repo.getState());
  on('POST', '/api/import', ({ body }) => repo.importState(parseBackup(body)));
  on('DELETE', '/api/data', () => repo.clearAll());

  const corsHeaders = (origin: string | undefined): Record<string, string> => {
    const allowed = options.corsOrigins ?? [];
    if (!origin || allowed.length === 0) return {};
    if (!allowed.includes('*') && !allowed.includes(origin)) return {};
    return {
      'Access-Control-Allow-Origin': allowed.includes('*') ? '*' : origin,
      'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '600',
      Vary: 'Origin',
    };
  };

  return async function handle(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const method = req.method ?? 'GET';
    const cors = corsHeaders(req.headers.origin);
    for (const [k, v] of Object.entries(cors)) res.setHeader(k, v);
    if (method === 'OPTIONS' && url.pathname.startsWith('/api/')) {
      res.writeHead(204);
      res.end();
      return;
    }

    if (!url.pathname.startsWith('/api/')) {
      if ((method === 'GET' || method === 'HEAD') && options.staticDir && serveStatic(options.staticDir, url.pathname, res)) return;
      return send(res, 404, { error: 'Não encontrado' });
    }

    try {
      // Abertos: /api/health (checagem do provedor de nuvem) e /api/auth/login (entrada do app).
      const open = url.pathname === '/api/health' || url.pathname === '/api/auth/login';
      const bearer = (req.headers.authorization ?? '').replace(/^Bearer\s+/i, '').trim();
      const user = bearer ? repo.sessionUser(bearer) : null;
      const fixedToken = Boolean(options.apiToken) && bearer === options.apiToken;
      // Havendo contas cadastradas no banco (ou API_TOKEN definido), tudo exige credencial.
      const authRequired = Boolean(options.apiToken) || repo.countUsers() > 0;
      if (!open && authRequired && !user && !fixedToken) throw new HttpError(401, 'Não autorizado');
      const candidates = routes.filter((r) => r.pattern.test(url.pathname));
      if (candidates.length === 0) throw new HttpError(404, 'Rota não encontrada');
      const route = candidates.find((r) => r.method === method);
      if (!route) throw new HttpError(405, 'Método não permitido');


      const match = url.pathname.match(route.pattern)!;
      const params = Object.fromEntries(route.keys.map((k, i) => [k, decodeURIComponent(match[i + 1])]));
      const body = method === 'POST' || method === 'PUT' ? await readJson(req) : undefined;
      const result = await route.handler({
        params, query: url.searchParams, body,
        user: user ?? undefined,
        token: user ? bearer : undefined,
      });

      const headers: Record<string, string> =
        url.pathname === '/api/export'
          ? { 'Content-Disposition': `attachment; filename="fintrack-backup-${todayISO()}.json"` }
          : {};
      const created = method === 'POST' && !/\/(import|parse|auth\/login|auth\/logout)$/.test(url.pathname);
      send(res, created ? 201 : 200, result, headers);
    } catch (error) {
      if (error instanceof ValidationError) return send(res, 422, { error: error.message, fields: error.fields });
      if (error instanceof NotFoundError) return send(res, 404, { error: error.message });
      if (error instanceof HttpError) return send(res, error.status, { error: error.message });
      console.error(error);
      send(res, 500, { error: 'Erro interno do servidor' });
    }
  };
}
