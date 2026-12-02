import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Wallet,
} from 'lucide-react';
import { cn } from '../../lib/cn';
import { MONTH_NAMES, addMonths, currentMonthKey, formatMonthLabel, makeMonthKey, parseMonthKey } from '@shared/format';
import type { MonthKey } from '@shared/types';
import { Button, IconButton, Kbd } from '../ui/primitives';

interface TopBarProps {
  month: MonthKey;
  onMonthChange: (month: MonthKey) => void;
  onNewEntry: () => void;
}

export function TopBar({ month, onMonthChange, onNewEntry }: TopBarProps) {
  const isCurrent = month === currentMonthKey();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/70 bg-[#090A0F]/75 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2.5">
          <span className="relative grid size-8 place-items-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 text-emerald-950 shadow-[0_0_24px_-4px_rgba(16,185,129,0.7)]">
            <Wallet size={16} strokeWidth={2.25} />
          </span>
          <div className="hidden leading-tight sm:block">
            <p className="text-sm font-semibold tracking-tight text-slate-100">Fintrack</p>
            <p className="text-[11px] text-slate-500">Finanças pessoais</p>
          </div>
        </div>

        <div className="mx-auto flex items-center gap-1 rounded-xl border border-slate-800/80 bg-slate-900/50 p-1 sm:mx-0 sm:ml-6">
          <IconButton icon={ChevronLeft} label="Mês anterior" onClick={() => onMonthChange(addMonths(month, -1))} />
          <MonthPicker month={month} onChange={onMonthChange} />
          <IconButton icon={ChevronRight} label="Próximo mês" onClick={() => onMonthChange(addMonths(month, 1))} />
        </div>

        {!isCurrent && (
          <span className="hidden md:block">
            <Button size="sm" variant="ghost" onClick={() => onMonthChange(currentMonthKey())}>
              Voltar para hoje
            </Button>
          </span>
        )}

        <div className="ml-auto flex items-center gap-2">
          <span className="hidden items-center gap-1.5 text-xs text-slate-500 lg:flex">
            <Kbd>N</Kbd> novo · <Kbd>←</Kbd>
            <Kbd>→</Kbd> mês
          </span>
          <span className="hidden sm:block">
            <Button variant="primary" icon={Plus} onClick={onNewEntry}>
              Novo lançamento
            </Button>
          </span>
        </div>
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------ */

function MonthPicker({ month, onChange }: { month: MonthKey; onChange: (m: MonthKey) => void }) {
  const [open, setOpen] = useState(false);
  const { year, monthIndex } = parseMonthKey(month);
  const [viewYear, setViewYear] = useState(year);
  const ref = useRef<HTMLDivElement>(null);
  const current = parseMonthKey(currentMonthKey());

  useEffect(() => setViewYear(year), [year]);
  useOutsideClick(ref, open, () => setOpen(false));

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex h-8 min-w-[168px] items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium text-slate-100 transition-colors hover:bg-slate-800/70"
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <CalendarDays size={14} className="text-emerald-400" />
        {formatMonthLabel(month)}
      </button>

      {open && (
        <div className="animate-pop-in absolute left-1/2 top-11 z-50 w-72 -translate-x-1/2 rounded-2xl border border-slate-700/70 bg-[#12151E]/95 p-3 shadow-2xl shadow-black/50 backdrop-blur-xl">
          <div className="mb-2 flex items-center justify-between">
            <IconButton icon={ChevronLeft} label="Ano anterior" onClick={() => setViewYear((y) => y - 1)} />
            <span className="font-mono text-sm font-semibold text-slate-200">{viewYear}</span>
            <IconButton icon={ChevronRight} label="Próximo ano" onClick={() => setViewYear((y) => y + 1)} />
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {MONTH_NAMES.map((name, index) => {
              const selected = viewYear === year && index === monthIndex;
              const isToday = viewYear === current.year && index === current.monthIndex;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => {
                    onChange(makeMonthKey(viewYear, index));
                    setOpen(false);
                  }}
                  className={cn(
                    'relative h-9 rounded-lg text-xs font-medium transition-colors',
                    selected
                      ? 'bg-emerald-500 text-emerald-950'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white',
                  )}
                >
                  {name.slice(0, 3)}
                  {isToday && !selected && (
                    <span className="absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full bg-emerald-400" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function useOutsideClick(ref: RefObject<HTMLElement | null>, active: boolean, onOutside: () => void) {
  const handler = useRef(onOutside);
  handler.current = onOutside;
  useEffect(() => {
    if (!active) return;
    const onPointer = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) handler.current();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && handler.current();
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [active, ref]);
}
