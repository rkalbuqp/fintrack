import type { ReactNode } from 'react';
import { ArrowDownRight, ArrowUpRight, CreditCard, Gauge, PiggyBank, Receipt, type LucideIcon } from 'lucide-react';
import { cn } from '../../lib/cn';
import { formatBRL, formatPercent } from '@shared/format';
import type { MonthSummary } from '@shared/types';
import { Money, ProgressBar } from '../ui/primitives';

interface KpiCardProps {
  label: string;
  icon: LucideIcon;
  accent: 'emerald' | 'rose' | 'indigo' | 'amber' | 'sky';
  value: ReactNode;
  footer: ReactNode;
  className?: string;
}

const ACCENTS: Record<KpiCardProps['accent'], { icon: string; glow: string }> = {
  emerald: { icon: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20', glow: 'from-emerald-500/10' },
  rose: { icon: 'text-rose-400 bg-rose-500/10 border-rose-500/20', glow: 'from-rose-500/10' },
  indigo: { icon: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20', glow: 'from-indigo-500/10' },
  amber: { icon: 'text-amber-400 bg-amber-500/10 border-amber-500/20', glow: 'from-amber-500/10' },
  sky: { icon: 'text-sky-400 bg-sky-500/10 border-sky-500/20', glow: 'from-sky-500/10' },
};

function KpiCard({ label, icon: Icon, accent, value, footer, className }: KpiCardProps) {
  const tone = ACCENTS[accent];
  return (
    <article className={cn('glass-panel group relative overflow-hidden rounded-2xl p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-slate-700/90', className)}>
      <div className={cn('pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-gradient-to-br to-transparent opacity-60 blur-2xl transition-opacity group-hover:opacity-100', tone.glow)} />
      <div className="relative flex items-center justify-between">
        <p className="text-xs font-medium text-slate-400">{label}</p>
        <span className={cn('grid size-7 place-items-center rounded-lg border', tone.icon)}>
          <Icon size={14} strokeWidth={2} />
        </span>
      </div>
      <div className="relative mt-3 text-[22px] font-semibold leading-none text-slate-50">{value}</div>
      <div className="relative mt-3 text-xs text-slate-500">{footer}</div>
    </article>
  );
}

export function KpiGrid({ summary }: { summary: MonthSummary }) {
  const receivedRatio = summary.incomeExpected > 0 ? summary.incomeReceived / summary.incomeExpected : 0;
  const rate = summary.commitmentRate;
  const rateTone =
    rate < 0.6
      ? { bar: 'bg-emerald-500', text: 'text-emerald-400', label: 'Saudável' }
      : rate < 0.85
        ? { bar: 'bg-amber-400', text: 'text-amber-300', label: 'Atenção' }
        : { bar: 'bg-rose-500', text: 'text-rose-400', label: 'Crítico' };
  const kinds = [
    { label: 'CLT', value: summary.incomeByKind.CLT },
    { label: 'NF', value: summary.incomeByKind.PJ_NF },
    { label: 'Outras', value: summary.incomeByKind.OTHER },
  ].filter((k) => k.value > 0);

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      <KpiCard
        label="Receitas do mês"
        icon={ArrowUpRight}
        accent="emerald"
        value={<Money value={summary.incomeReceived} />}
        footer={
          <div className="space-y-2">
            <ProgressBar value={receivedRatio} />
            <p>
              recebido de <span className="font-mono text-slate-300">{formatBRL(summary.incomeExpected)}</span> previsto
            </p>
            {kinds.length > 0 && (
              <p className="flex flex-wrap gap-x-2.5 text-[11px]">
                {kinds.map((k) => (
                  <span key={k.label}>
                    {k.label} <span className="font-mono text-slate-400">{formatBRL(k.value)}</span>
                  </span>
                ))}
              </p>
            )}
          </div>
        }
      />
      <KpiCard
        label="Contas fixas"
        icon={Receipt}
        accent="rose"
        value={<Money value={summary.fixedTotal} />}
        footer={
          <div className="flex items-center justify-between gap-2">
            <span>
              <span className="font-mono text-emerald-400">{formatBRL(summary.fixedPaid)}</span> pago
            </span>
            <span>
              <span className="font-mono text-amber-300">{formatBRL(summary.fixedPending)}</span> pendente
            </span>
          </div>
        }
      />
      <KpiCard
        label="Faturas de cartão"
        icon={CreditCard}
        accent="indigo"
        value={<Money value={summary.cardsTotal} />}
        footer={
          summary.installmentsCount > 0
            ? `${summary.installmentsCount} ${summary.installmentsCount === 1 ? 'lançamento' : 'lançamentos'} nas faturas do mês`
            : 'Nenhuma parcela neste mês'
        }
      />
      <KpiCard
        label="Saldo livre real"
        icon={summary.freeBalance >= 0 ? PiggyBank : ArrowDownRight}
        accent={summary.freeBalance >= 0 ? 'sky' : 'rose'}
        value={<Money value={summary.freeBalance} tone="auto" />}
        footer={
          <span title="Receitas recebidas − (fixas pagas + gastos avulsos + parcelas do mês). VA/VR ficam fora.">
            Projeção fim do mês{' '}
            <span className={cn('font-mono', summary.projectedBalance >= 0 ? 'text-slate-300' : 'text-rose-400')}>
              {summary.projectedBalance < 0 ? '− ' : ''}
              {formatBRL(Math.abs(summary.projectedBalance))}
            </span>
          </span>
        }
      />
      <KpiCard
        label="Comprometimento da renda"
        icon={Gauge}
        accent={rate < 0.6 ? 'emerald' : rate < 0.85 ? 'amber' : 'rose'}
        className="sm:col-span-2 lg:col-span-2 xl:col-span-1"
        value={
          <span className="flex items-baseline gap-2">
            <span className="font-mono tabular-nums">{formatPercent(rate)}</span>
            <span className={cn('text-xs font-medium', rateTone.text)}>{rateTone.label}</span>
          </span>
        }
        footer={
          <div className="space-y-2">
            <ProgressBar value={rate} barClassName={rateTone.bar} />
            <p>fixas + cartões + avulsos sobre a receita prevista</p>
          </div>
        }
      />
    </div>
  );
}
