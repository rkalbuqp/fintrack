import type { ButtonHTMLAttributes, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/cn';
import { formatBRL } from '@shared/format';
import { getCategory } from '../../lib/categories';
import type { CategoryId } from '@shared/types';

/* ------------------------------------------------------------------ */
/* Money                                                                */
/* ------------------------------------------------------------------ */

interface MoneyProps {
  value: number;
  sign?: 1 | -1 | 0;
  className?: string;
  tone?: 'auto' | 'neutral';
}

export function Money({ value, sign = 0, className, tone = 'neutral' }: MoneyProps) {
  const prefix = sign === 1 ? '+ ' : sign === -1 ? '− ' : value < 0 ? '− ' : '';
  const color =
    tone === 'auto'
      ? sign === 1 || (sign === 0 && value > 0)
        ? 'text-emerald-400'
        : sign === -1 || value < 0
          ? 'text-rose-400'
          : 'text-slate-300'
      : '';
  return (
    <span className={cn('font-mono tabular-nums tracking-tight', color, className)}>
      {prefix}
      {formatBRL(Math.abs(value))}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Badge                                                                */
/* ------------------------------------------------------------------ */

type BadgeTone = 'emerald' | 'rose' | 'amber' | 'indigo' | 'slate' | 'sky';

const BADGE_TONES: Record<BadgeTone, string> = {
  emerald: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300',
  rose: 'border-rose-500/25 bg-rose-500/10 text-rose-300',
  amber: 'border-amber-500/25 bg-amber-500/10 text-amber-300',
  indigo: 'border-indigo-500/25 bg-indigo-500/10 text-indigo-300',
  sky: 'border-sky-500/25 bg-sky-500/10 text-sky-300',
  slate: 'border-slate-700/80 bg-slate-800/50 text-slate-400',
};

export function Badge({
  tone = 'slate',
  icon: Icon,
  children,
  className,
}: {
  tone?: BadgeTone;
  icon?: LucideIcon;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[11px] font-medium leading-none',
        BADGE_TONES[tone],
        className,
      )}
    >
      {Icon && <Icon size={11} strokeWidth={2} />}
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* ProgressBar                                                          */
/* ------------------------------------------------------------------ */

export function ProgressBar({
  value,
  className,
  barClassName,
}: {
  value: number;
  className?: string;
  barClassName?: string;
}) {
  const pct = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0)) * 100;
  return (
    <div
      className={cn('h-1.5 w-full overflow-hidden rounded-full bg-slate-800/80', className)}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-700 ease-out', barClassName ?? 'bg-emerald-500')}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* CategoryIcon                                                         */
/* ------------------------------------------------------------------ */

export function CategoryIcon({ category, size = 'md' }: { category: CategoryId; size?: 'sm' | 'md' }) {
  const meta = getCategory(category);
  const Icon = meta.icon;
  const box = size === 'sm' ? 'size-7 rounded-lg' : 'size-9 rounded-xl';
  return (
    <span
      className={cn('grid shrink-0 place-items-center border', box)}
      style={{ color: meta.color, backgroundColor: `${meta.color}14`, borderColor: `${meta.color}33` }}
      title={meta.label}
    >
      <Icon size={size === 'sm' ? 14 : 16} strokeWidth={1.9} />
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Botões                                                               */
/* ------------------------------------------------------------------ */

type ButtonVariant = 'primary' | 'ghost' | 'outline' | 'danger';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-emerald-500 text-emerald-950 hover:bg-emerald-400 shadow-[0_0_0_1px_rgba(16,185,129,0.4),0_8px_24px_-8px_rgba(16,185,129,0.6)]',
  ghost: 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100',
  outline: 'border border-slate-700/80 bg-slate-900/40 text-slate-200 hover:border-slate-600 hover:bg-slate-800/60',
  danger: 'bg-rose-500/90 text-white hover:bg-rose-500',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  icon?: LucideIcon;
  size?: 'sm' | 'md';
}

export function Button({ variant = 'outline', icon: Icon, size = 'md', className, children, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50',
        size === 'sm' ? 'h-8 px-2.5 text-xs' : 'h-9 px-3.5 text-sm',
        BUTTON_VARIANTS[variant],
        className,
      )}
      {...rest}
    >
      {Icon && <Icon size={size === 'sm' ? 14 : 16} strokeWidth={2} />}
      {children}
    </button>
  );
}

export function IconButton({
  icon: Icon,
  label,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'grid size-8 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-slate-800/70 hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50',
        className,
      )}
      {...rest}
    >
      <Icon size={15} strokeWidth={1.9} />
    </button>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-slate-700 bg-slate-800/80 px-1 font-mono text-[10px] text-slate-400">
      {children}
    </kbd>
  );
}
