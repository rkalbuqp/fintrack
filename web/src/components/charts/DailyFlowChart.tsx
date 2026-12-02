import { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartColumn } from 'lucide-react';
import { formatBRL, formatCompactBRL, parseMonthKey, MONTH_NAMES } from '@shared/format';
import type { DailyFlowPoint, MonthKey } from '@shared/types';
import { Panel } from '../ui/Panel';
import { EmptyState } from '../ui/EmptyState';
import { ChartTooltip } from './ChartTooltip';

const INCOME_COLOR = '#10B981';
const EXPENSE_COLOR = '#F43F5E';

interface DailyFlowChartProps {
  data: DailyFlowPoint[];
  month: MonthKey;
}

export function DailyFlowChart({ data, month }: DailyFlowChartProps) {
  const totals = useMemo(
    () =>
      data.reduce(
        (acc, p) => ({ income: acc.income + p.income, expense: acc.expense + p.expense }),
        { income: 0, expense: 0 },
      ),
    [data],
  );
  const hasData = totals.income > 0 || totals.expense > 0;
  const { monthIndex } = parseMonthKey(month);
  const monthShort = MONTH_NAMES[monthIndex].slice(0, 3).toLowerCase();

  return (
    <Panel
      title="Receitas vs. despesas"
      subtitle="Fluxo diário do mês — fixas no vencimento, cartões na data da fatura"
      icon={ChartColumn}
      className="lg:col-span-8"
      action={
        hasData && (
          <div className="hidden items-center gap-4 text-xs sm:flex">
            <LegendItem color={INCOME_COLOR} label="Receitas" value={totals.income} />
            <LegendItem color={EXPENSE_COLOR} label="Despesas" value={totals.expense} />
          </div>
        )
      }
    >
      {hasData ? (
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} barGap={2} barCategoryGap="22%" margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#1E2433" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tick={{ fill: '#64748B', fontSize: 11 }}
                interval={2}
                tickMargin={8}
              />
              <YAxis
                tickFormatter={(v: number) => formatCompactBRL(v)}
                tickLine={false}
                axisLine={false}
                width={64}
                tick={{ fill: '#64748B', fontSize: 11 }}
              />
              <Tooltip
                cursor={{ fill: 'rgba(148, 163, 184, 0.06)' }}
                content={<ChartTooltip labelFormatter={(label) => `Dia ${label} de ${monthShort}`} />}
              />
              <Bar dataKey="income" name="Receitas" fill={INCOME_COLOR} radius={[4, 4, 0, 0]} maxBarSize={12} />
              <Bar dataKey="expense" name="Despesas" fill={EXPENSE_COLOR} radius={[4, 4, 0, 0]} maxBarSize={12} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <EmptyState
          icon={ChartColumn}
          title="Sem movimentações neste mês"
          description="Assim que você registrar receitas ou despesas, o fluxo diário aparece aqui."
          className="h-[260px]"
        />
      )}
    </Panel>
  );
}

function LegendItem({ color, label, value }: { color: string; label: string; value: number }) {
  return (
    <span className="flex items-center gap-1.5 text-slate-400">
      <span className="size-2 rounded-[3px]" style={{ backgroundColor: color }} />
      {label}
      <span className="font-mono tabular-nums text-slate-200">{formatBRL(value)}</span>
    </span>
  );
}
