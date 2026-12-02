import { useState } from 'react';
import { Heart, Sparkles } from 'lucide-react';
import { cn } from '../../lib/cn';
import { formatBRL } from '@shared/format';
import { MOOD_LABEL, OUTFIT_LABEL } from '@shared/oliver';
import type { OliverOutfit, OliverState } from '@shared/types';
import { Badge } from '../ui/primitives';
import { OliverAvatar } from './OliverAvatar';

const OUTFITS = Object.keys(OUTFIT_LABEL) as OliverOutfit[];

/** Card do Oliver: humor pelo histórico de todos os meses + época do ano + datas do casal. */
export function OliverCard({ oliver }: { oliver: OliverState }) {
  const [preview, setPreview] = useState<OliverOutfit | 'auto'>('auto');
  const outfit = preview === 'auto' ? oliver.outfit : preview;
  const annual = oliver.occasion?.id === 'wedding_annual';
  const trend = oliver.metrics.trend === 'up' ? 'em alta' : oliver.metrics.trend === 'down' ? 'em queda' : 'estável';

  return (
    <section
      className={cn(
        'glass-panel relative flex flex-col gap-4 overflow-hidden rounded-2xl p-5 sm:flex-row sm:items-center',
        annual && 'border-pink-400/40 bg-gradient-to-r from-pink-500/15 via-amber-400/10 to-transparent',
      )}
    >
      <div className="pointer-events-none absolute -left-10 -top-10 size-48 rounded-full bg-orange-400/10 blur-3xl" />
      <OliverAvatar mood={oliver.mood} outfit={outfit} size={132} className="relative mx-auto shrink-0 drop-shadow-[0_8px_24px_rgba(251,146,60,0.25)] sm:mx-0" />
      <div className="relative min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone="amber">Oliver · {MOOD_LABEL[oliver.mood]}</Badge>
          {oliver.season && <Badge tone="sky" icon={Sparkles}>{oliver.season.label}</Badge>}
          {oliver.occasion && (
            <Badge tone="rose" icon={Heart}>
              {oliver.occasion.id === 'dating_monthly' ? 'Namoro' : 'Casamento'}
            </Badge>
          )}
        </div>
        <h2 className={cn('font-semibold tracking-tight text-slate-50', annual ? 'text-xl' : 'text-lg')}>{oliver.headline}</h2>
        <p className="text-sm leading-relaxed text-slate-300">{oliver.message}</p>
        {oliver.reasons.length > 1 && (
          <ul className="list-inside list-disc text-xs text-slate-500">
            {oliver.reasons.slice(1).map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        )}
        <p className="text-[11px] text-slate-500">
          Histórico de {oliver.metrics.monthsWithData} {oliver.metrics.monthsWithData === 1 ? 'mês' : 'meses'} · média de receitas{' '}
          <span className="font-mono text-slate-400">{formatBRL(oliver.metrics.avgIncome)}</span> · média de gastos{' '}
          <span className="font-mono text-slate-400">{formatBRL(oliver.metrics.avgExpenses)}</span> · sobra acumulada{' '}
          <span className={cn('font-mono', oliver.metrics.cumulative < 0 ? 'text-rose-300' : 'text-emerald-300')}>{formatBRL(oliver.metrics.cumulative)}</span> · {trend}
        </p>
      </div>
      <label className="relative flex shrink-0 flex-col gap-1 text-[11px] text-slate-500 sm:self-start">
        Pré-visualizar fantasia
        <select
          value={preview}
          onChange={(e) => setPreview(e.target.value as OliverOutfit | 'auto')}
          className="h-8 rounded-lg border border-slate-700/80 bg-[#0E1118] px-2 text-xs text-slate-200 [color-scheme:dark]"
        >
          <option value="auto">Automático ({OUTFIT_LABEL[oliver.outfit]})</option>
          {OUTFITS.map((o) => (
            <option key={o} value={o}>
              {OUTFIT_LABEL[o]}
            </option>
          ))}
        </select>
      </label>
    </section>
  );
}
