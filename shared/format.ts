import type { ISODate, MonthKey } from './types.ts';

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

const compactFormatter = new Intl.NumberFormat('pt-BR', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

const percentFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'percent',
  maximumFractionDigits: 0,
});

export const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

export function formatBRL(value: number): string {
  return currencyFormatter.format(roundMoney(value));
}

export function formatCompactBRL(value: number): string {
  if (Math.abs(value) < 1000) return `R$ ${Math.round(value)}`;
  return `R$ ${compactFormatter.format(value)}`;
}

export function formatPercent(ratio: number): string {
  return percentFormatter.format(Number.isFinite(ratio) ? ratio : 0);
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function toCents(value: number): number {
  return Math.round(value * 100);
}

/* ------------------------------------------------------------------ */
/* Datas (tudo em horário local, sem dependência de fuso UTC)           */
/* ------------------------------------------------------------------ */

const pad = (n: number) => String(n).padStart(2, '0');

export function toISODate(date: Date): ISODate {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseISODate(iso: ISODate): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function todayISO(): ISODate {
  return toISODate(new Date());
}

export function monthKeyOf(iso: ISODate): MonthKey {
  return iso.slice(0, 7) as MonthKey;
}

export function makeMonthKey(year: number, monthIndex: number): MonthKey {
  const normalized = new Date(year, monthIndex, 1);
  return `${normalized.getFullYear()}-${pad(normalized.getMonth() + 1)}` as MonthKey;
}

export function parseMonthKey(key: MonthKey): { year: number; monthIndex: number } {
  const [y, m] = key.split('-').map(Number);
  return { year: y, monthIndex: m - 1 };
}

export function currentMonthKey(): MonthKey {
  const now = new Date();
  return makeMonthKey(now.getFullYear(), now.getMonth());
}

export function addMonths(key: MonthKey, delta: number): MonthKey {
  const { year, monthIndex } = parseMonthKey(key);
  return makeMonthKey(year, monthIndex + delta);
}

/** Diferença em meses de `from` até `to` (to - from). */
export function monthDiff(from: MonthKey, to: MonthKey): number {
  const a = parseMonthKey(from);
  const b = parseMonthKey(to);
  return (b.year - a.year) * 12 + (b.monthIndex - a.monthIndex);
}

export function compareMonth(a: MonthKey, b: MonthKey): number {
  return monthDiff(b, a);
}

export function daysInMonth(key: MonthKey): number {
  const { year, monthIndex } = parseMonthKey(key);
  return new Date(year, monthIndex + 1, 0).getDate();
}

/** Data ISO do dia `day` no mês `key`, limitando ao último dia do mês. */
export function dateInMonth(key: MonthKey, day: number): ISODate {
  const safeDay = Math.min(Math.max(1, day), daysInMonth(key));
  return `${key}-${pad(safeDay)}`;
}

export function formatMonthLabel(key: MonthKey): string {
  const { year, monthIndex } = parseMonthKey(key);
  return `${MONTH_NAMES[monthIndex]} ${year}`;
}

export function formatShortMonth(key: MonthKey): string {
  const { year, monthIndex } = parseMonthKey(key);
  return `${MONTH_NAMES[monthIndex].slice(0, 3).toLowerCase()}/${String(year).slice(2)}`;
}

export function formatDayMonth(iso: ISODate): string {
  const d = parseISODate(iso);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
}

export function formatLongDate(iso: ISODate): string {
  return parseISODate(iso).toLocaleDateString('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  });
}

export function daysBetween(fromISO: ISODate, toISO: ISODate): number {
  const ms = parseISODate(toISO).getTime() - parseISODate(fromISO).getTime();
  return Math.round(ms / 86_400_000);
}

export function createId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${random}`;
}

/** Converte texto digitado ("1.200,50", "1200.5", "R$ 99") em número. */
export function parseMoneyInput(raw: string): number {
  const cleaned = raw.replace(/[^\d,.-]/g, '');
  if (!cleaned) return Number.NaN;
  const hasComma = cleaned.includes(',');
  const normalized = hasComma ? cleaned.replace(/\./g, '').replace(',', '.') : cleaned;
  return Number.parseFloat(normalized);
}
