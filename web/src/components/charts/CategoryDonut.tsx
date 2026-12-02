import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { ChartPie } from 'lucide-react';
import { formatBRL, formatPercent } from '@shared/format';
import type { CategorySlice } from '@shared/types';
import { Panel } from '../ui/Panel';
import { EmptyState } from '../ui/EmptyState';
import { ChartTooltip } from './ChartTooltip';

export function CategoryDonut({ data }: { data: CategorySlice[] }) {
  const total = data.reduce((sum, d) => sum + d.value, 0);

  return (
    <Panel title="Despesas por categoria" subtitle="Fixas + cartões + variáveis" icon={ChartPie} className="lg:col-span-4">
      {data.length === 0 ? (
        <EmptyState
          icon={ChartPie}
          title="Nada para mostrar"
          description="Sem despesas registradas neste mês."
          className="h-[260px]"
        />
      ) : (
        <div className="flex h-full flex-col gap-4">
          <div className="relative mx-auto h-[168px] w-[168px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  innerRadius="72%"
                  outerRadius="100%"
                  paddingAngle={data.length > 1 ? 2 : 0}
                  startAngle={90}
                  endAngle={-270}
                  stroke="none"
                  isAnimationActive
                >
                  {data.map((slice) => (
                    <Cell key={slice.id} fill={slice.color} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[11px] text-slate-500">Total</span>
              <span className="font-mono text-base font-semibold tabular-nums text-slate-100">{formatBRL(total)}</span>
            </div>
          </div>

          <ul className="space-y-1.5">
            {data.slice(0, 6).map((slice) => (
              <li key={slice.id} className="flex items-center gap-2 text-xs">
                <span className="size-2 shrink-0 rounded-[3px]" style={{ backgroundColor: slice.color }} />
                <span className="flex-1 truncate text-slate-400">{slice.name}</span>
                <span className="font-mono tabular-nums text-slate-500">{formatPercent(slice.share)}</span>
                <span className="w-24 text-right font-mono tabular-nums text-slate-200">{formatBRL(slice.value)}</span>
              </li>
            ))}
            {data.length > 6 && (
              <li className="pt-0.5 text-[11px] text-slate-600">+ {data.length - 6} categorias menores no gráfico</li>
            )}
          </ul>
        </div>
      )}
    </Panel>
  );
}
