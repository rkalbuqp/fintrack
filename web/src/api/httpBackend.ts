import { ApiError, type BackendInfo, type FinanceBackend } from './backend';

/* ------------------------------------------------------------------ */
/* Conexão: variáveis do build, sobrescritas pela tela de Configurações */
/* ------------------------------------------------------------------ */

export interface ApiConnection {
  url: string;
  token: string;
}

const STORAGE_KEY = 'fintrack:api-connection';

export function getApiConnection(): ApiConnection {
  const fromEnv: ApiConnection = {
    url: ((import.meta.env.VITE_API_URL as string | undefined) ?? '').replace(/\/$/, ''),
    token: (import.meta.env.VITE_API_TOKEN as string | undefined) ?? '',
  };
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<ApiConnection> | null;
    if (saved) return { url: (saved.url ?? fromEnv.url).replace(/\/$/, ''), token: saved.token ?? fromEnv.token };
  } catch {
    /* storage indisponível */
  }
  return fromEnv;
}

export function saveApiConnection(conn: ApiConnection | null) {
  try {
    if (conn) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(conn));
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage indisponível */
  }
}

async function request<T>(method: string, path: string, body?: unknown, conn = getApiConnection()): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${conn.url}/api${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(conn.token ? { Authorization: `Bearer ${conn.token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, `Não foi possível conectar à API${conn.url ? ` em ${conn.url}` : ''}. O servidor está rodando?`);
  }

  const text = await res.text();
  let payload: unknown;
  try {
    payload = text ? JSON.parse(text) : undefined;
  } catch {
    payload = undefined;
  }
  if (!res.ok) {
    const err = (payload ?? {}) as { error?: string; fields?: Record<string, string> };
    if (res.status === 401) throw new ApiError(401, 'A API pediu um token. Informe-o em Configurações → Conexão.');
    const detail = err.fields ? ` (${Object.entries(err.fields).map(([k, v]) => `${k}: ${v}`).join('; ')})` : '';
    throw new ApiError(res.status, `${err.error ?? `Erro ${res.status}`}${detail}`, err.fields);
  }
  return payload as T;
}

/** Testa uma conexão antes de salvá-la. */
export async function testApiConnection(conn: ApiConnection): Promise<BackendInfo> {
  return toInfo(await request('GET', '/info', undefined, conn), conn);
}

interface InfoPayload {
  node: string;
  database: string | null;
  startedAt: string | null;
  authRequired: boolean;
  schemaVersion: number;
  counts: Record<string, number>;
}

function toInfo(p: InfoPayload, conn: ApiConnection): BackendInfo {
  return {
    kind: 'http',
    label: 'API Node.js + SQLite',
    details: [
      { label: 'Endereço', value: conn.url || `${window.location.origin} (mesma origem)` },
      { label: 'Banco', value: p.database ?? '—' },
      { label: 'Versão do schema', value: String(p.schemaVersion) },
      { label: 'Node.js', value: p.node },
      { label: 'Autenticação', value: p.authRequired ? 'Token exigido' : 'Sem token' },
      { label: 'No ar desde', value: p.startedAt ? new Date(p.startedAt).toLocaleString('pt-BR') : '—' },
    ],
    counts: p.counts,
  };
}

const q = (month: string) => `?fromMonth=${encodeURIComponent(month)}`;
const id = (value: string) => encodeURIComponent(value);

export const httpBackend: FinanceBackend = {
  loadState: () => request('GET', '/state'),
  info: async () => toInfo(await request('GET', '/info'), getApiConnection()),

  updateSettings: (input) => request('PUT', '/settings', input),

  createIncome: (input) => request('POST', '/incomes', input),
  updateIncome: (x, input) => request('PUT', `/incomes/${id(x)}`, input),
  removeIncome: (x, fromMonth) => request('DELETE', `/incomes/${id(x)}${q(fromMonth)}`),

  createTransaction: (input) => request('POST', '/transactions', input),
  updateTransaction: (x, input) => request('PUT', `/transactions/${id(x)}`, input),
  removeTransaction: (x) => request('DELETE', `/transactions/${id(x)}`),

  createFixedExpense: (input) => request('POST', '/fixed-expenses', input),
  updateFixedExpense: (x, input) => request('PUT', `/fixed-expenses/${id(x)}`, input),
  setFixedExpensePaid: (x, month, paid) => request('PUT', `/fixed-expenses/${id(x)}/payments/${month}`, { paid }),
  removeFixedExpense: (x, fromMonth) => request('DELETE', `/fixed-expenses/${id(x)}${q(fromMonth)}`),

  createCard: (input) => request('POST', '/cards', input),
  updateCard: (x, input) => request('PUT', `/cards/${id(x)}`, input),
  removeCard: (x) => request('DELETE', `/cards/${id(x)}`),

  createCardExpense: (input) => request('POST', '/card-expenses', input),
  updateCardExpense: (x, input) => request('PUT', `/card-expenses/${id(x)}`, input),
  removeCardExpense: (x) => request('DELETE', `/card-expenses/${id(x)}`),
  updateInstallment: (x, amount) => request('PUT', `/card-installments/${id(x)}`, { amount }),
  removeInstallment: (x) => request('DELETE', `/card-installments/${id(x)}`),

  createPayslip: (input) => request('POST', '/payslips', input),
  updatePayslip: (x, input) => request('PUT', `/payslips/${id(x)}`, input),
  removePayslip: (x) => request('DELETE', `/payslips/${id(x)}`),

  createWallet: (input) => request('POST', '/benefit-wallets', input),
  updateWallet: (x, input) => request('PUT', `/benefit-wallets/${id(x)}`, input),
  removeWallet: (x, fromMonth) => request('DELETE', `/benefit-wallets/${id(x)}${q(fromMonth)}`),

  createBenefitTransaction: (input) => request('POST', '/benefit-transactions', input),
  updateBenefitTransaction: (x, input) => request('PUT', `/benefit-transactions/${id(x)}`, input),
  removeBenefitTransaction: (x) => request('DELETE', `/benefit-transactions/${id(x)}`),

  recordSettlement: (input) => request('POST', '/settlements', input),
  removeSettlement: (month) => request('DELETE', `/settlements/${month}`),

  exportBackup: () => request('GET', '/export'),
  importBackup: (backup) => request('POST', '/import', backup),
  clearAll: () => request('DELETE', '/data'),
};
