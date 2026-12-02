import { Nfc } from 'lucide-react';
import { cn } from '../../lib/cn';
import { formatBRL } from '@shared/format';
import type { CardBrand, CreditCard } from '@shared/types';

interface CreditCardVisualProps {
  card: CreditCard;
  selected?: boolean;
  onSelect?: () => void;
}

/** Cartão virtual com acabamento metálico, chip e gradiente da instituição. */
export function CreditCardVisual({ card, selected, onSelect }: CreditCardVisualProps) {
  const usedRatio = card.limitTotal > 0 ? 1 - card.limitAvailable / card.limitTotal : 0;

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={`Selecionar cartão ${card.name} final ${card.last4Digits}`}
      className={cn(
        'group relative aspect-[1.586] w-[248px] shrink-0 snap-start overflow-hidden rounded-2xl bg-gradient-to-br p-4 text-left text-white transition-all duration-300 focus-visible:outline-none',
        card.colorGradient,
        selected
          ? 'shadow-[0_20px_50px_-15px_rgba(99,102,241,0.55)] ring-2 ring-indigo-400/70 ring-offset-2 ring-offset-[#12151E]'
          : 'opacity-70 shadow-lg shadow-black/40 hover:-translate-y-1 hover:opacity-100',
      )}
    >
      {/* brilho metálico + textura */}
      <span className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,transparent_20%,rgba(255,255,255,0.18)_40%,transparent_55%)] opacity-60 transition-transform duration-700 group-hover:translate-x-6" />
      <span className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_-10%,rgba(255,255,255,0.25),transparent_45%)]" />
      <span className="pointer-events-none absolute inset-0 rounded-2xl border border-white/15" />

      <div className="relative flex h-full flex-col justify-between">
        <div className="flex items-start justify-between">
          <span className="max-w-[150px] truncate text-[13px] font-semibold tracking-tight drop-shadow">{card.name}</span>
          <Nfc size={18} className="rotate-0 text-white/70" />
        </div>

        <div className="flex items-center gap-3">
          <Chip />
        </div>

        <div className="space-y-2">
          <div className="flex items-end justify-between">
            <span className="font-mono text-sm tracking-[0.2em] text-white/90 drop-shadow">•••• {card.last4Digits}</span>
            <BrandMark brand={card.brand} />
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full bg-white/80" style={{ width: `${Math.min(100, Math.max(0, usedRatio * 100))}%` }} />
          </div>
          <div className="flex justify-between text-[10px] font-medium text-white/70">
            <span>Disponível</span>
            <span className="font-mono tabular-nums text-white/90">{formatBRL(card.limitAvailable)}</span>
          </div>
        </div>
      </div>
    </button>
  );
}

function Chip() {
  return (
    <span className="relative block h-7 w-9 overflow-hidden rounded-md bg-gradient-to-br from-amber-200 via-yellow-400 to-amber-600 shadow-inner">
      <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-amber-800/40" />
      <span className="absolute inset-y-0 left-1/3 w-px bg-amber-800/40" />
      <span className="absolute inset-y-0 left-2/3 w-px bg-amber-800/40" />
      <span className="absolute left-1/3 top-1/4 h-1/2 w-1/3 rounded-sm border border-amber-800/40" />
    </span>
  );
}

function BrandMark({ brand }: { brand: CardBrand }) {
  if (brand === 'mastercard') {
    return (
      <span className="flex items-center" aria-label="Mastercard">
        <span className="size-6 rounded-full bg-[#EB001B]/90" />
        <span className="-ml-2.5 size-6 rounded-full bg-[#F79E1B]/90 mix-blend-screen" />
      </span>
    );
  }
  const label: Record<Exclude<CardBrand, 'mastercard'>, string> = { visa: 'VISA', elo: 'elo', amex: 'AMEX' };
  return (
    <span className={cn('font-black italic tracking-tight text-white drop-shadow', brand === 'elo' ? 'text-lg not-italic' : 'text-base')}>
      {label[brand]}
    </span>
  );
}
