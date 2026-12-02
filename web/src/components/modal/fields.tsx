import type { InputHTMLAttributes, ReactNode } from 'react';
import { ChevronDown, type LucideIcon } from 'lucide-react';
import { cn } from '../../lib/cn';
import { categoriesFor } from '../../lib/categories';
import type { CategoryId, TransactionType } from '@shared/types';

export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn('block space-y-1.5', className)}>
      <span className="flex items-center justify-between text-xs font-medium text-slate-400">
        {label}
        {hint && !error && <span className="font-normal text-slate-500">{hint}</span>}
        {error && <span className="font-normal text-rose-400">{error}</span>}
      </span>
      {children}
    </label>
  );
}

const inputBase =
  'h-10 w-full rounded-xl border bg-[#0E1118] px-3 text-sm text-slate-100 placeholder:text-slate-600 transition-colors focus:outline-none focus:ring-2 [color-scheme:dark]';

export function TextInput({ invalid, className, ...rest }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return (
    <input
      className={cn(
        inputBase,
        invalid
          ? 'border-rose-500/60 focus:ring-rose-500/20'
          : 'border-slate-700/80 focus:border-emerald-500/60 focus:ring-emerald-500/15',
        className,
      )}
      {...rest}
    />
  );
}

export function MoneyInput({
  value,
  onChange,
  invalid,
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
  autoFocus?: boolean;
}) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-slate-500">R$</span>
      <TextInput
        inputMode="decimal"
        placeholder="0,00"
        value={value}
        autoFocus={autoFocus}
        data-autofocus={autoFocus ? true : undefined}
        invalid={invalid}
        onChange={(e) => onChange(e.target.value.replace(/[^\d,.]/g, ''))}
        className="pl-10 font-mono text-base tabular-nums"
      />
    </div>
  );
}

export function SelectInput({
  value,
  onChange,
  children,
  invalid,
}: {
  value: string;
  onChange: (v: string) => void;
  children: ReactNode;
  invalid?: boolean;
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          inputBase,
          'appearance-none pr-9',
          invalid ? 'border-rose-500/60' : 'border-slate-700/80 focus:border-emerald-500/60 focus:ring-emerald-500/15',
        )}
      >
        {children}
      </select>
      <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500" />
    </div>
  );
}

export function CategoryPicker({
  type,
  value,
  onChange,
  exclude = [],
}: {
  type: TransactionType;
  value: CategoryId;
  onChange: (id: CategoryId) => void;
  exclude?: CategoryId[];
}) {
  const options = categoriesFor(type).filter((c) => !exclude.includes(c.id));
  return (
    <div className="space-y-1.5">
      <span className="text-xs font-medium text-slate-400">Categoria</span>
      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
        {options.map((cat) => {
          const Icon = cat.icon;
          const active = value === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onChange(cat.id)}
              aria-pressed={active}
              className={cn(
                'flex h-16 flex-col items-center justify-center gap-1.5 rounded-xl border text-[11px] font-medium transition-all active:scale-95',
                active
                  ? 'border-transparent text-slate-50'
                  : 'border-slate-800 bg-slate-900/40 text-slate-400 hover:border-slate-700 hover:text-slate-200',
              )}
              style={
                active
                  ? { backgroundColor: `${cat.color}26`, boxShadow: `inset 0 0 0 1.5px ${cat.color}` }
                  : undefined
              }
            >
              <Icon size={17} strokeWidth={1.9} style={{ color: active ? cat.color : undefined }} />
              {cat.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Classes literais (o Tailwind só gera classes que aparecem inteiras no código). */
const COLS: Record<number, string> = { 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-4', 5: 'grid-cols-5', 6: 'grid-cols-6' };
const SM_COLS: Record<number, string> = { 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3', 4: 'sm:grid-cols-4', 5: 'sm:grid-cols-5', 6: 'sm:grid-cols-6' };
function gridClass(count: number, mobile?: number) {
  return mobile ? `${COLS[mobile] ?? 'grid-cols-3'} ${SM_COLS[count] ?? 'sm:grid-cols-6'}` : (COLS[count] ?? 'grid-cols-3');
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  columnsOnMobile,
}: {
  value: T;
  onChange: (v: T) => void;
  options: Array<{ value: T; label: string; icon?: LucideIcon }>;
  /** Quebra em N colunas abaixo de 640px (opções demais para uma linha). */
  columnsOnMobile?: number;
}) {
  return (
    <div className={cn('grid gap-1 rounded-xl border border-slate-800 bg-[#0E1118] p-1', gridClass(options.length, columnsOnMobile))}>
      {options.map((opt) => {
        const Icon = opt.icon;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            aria-pressed={value === opt.value}
            className={cn(
              'flex h-8 items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors',
              value === opt.value ? 'bg-slate-700/80 text-white' : 'text-slate-400 hover:text-slate-200',
            )}
          >
            {Icon && <Icon size={13} />}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/40 px-3.5 py-3 text-left transition-colors hover:border-slate-700"
    >
      <span>
        <span className="block text-sm text-slate-200">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-slate-500">{description}</span>}
      </span>
      <span
        className={cn(
          'relative h-5 w-9 shrink-0 rounded-full transition-colors',
          checked ? 'bg-emerald-500' : 'bg-slate-700',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 size-4 rounded-full bg-white shadow transition-transform',
            checked ? 'translate-x-[18px]' : 'translate-x-0.5',
          )}
        />
      </span>
    </button>
  );
}
