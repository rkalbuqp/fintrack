import { formatBRL } from '@shared/format';

/** Formato mínimo do payload que o Recharts injeta no `content` do Tooltip. */
export interface TooltipPayloadItem {
  name?: string | number;
  value?: number | string;
  color?: string;
  fill?: string;
  dataKey?: string | number;
  payload?: Record<string, unknown>;
}

export interface ChartTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string | number;
  labelFormatter?: (label: string | number) => string;
}

export function ChartTooltip({ active, payload, label, labelFormatter }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const title = label !== undefined && labelFormatter ? labelFormatter(label) : label;

  return (
    <div className="min-w-[160px] rounded-xl border border-slate-700/80 bg-[#0E1118]/95 px-3 py-2.5 text-xs shadow-xl shadow-black/50 backdrop-blur">
      {title !== undefined && title !== '' && <p className="mb-1.5 font-medium text-slate-300">{title}</p>}
      <ul className="space-y-1">
        {payload.map((item) => (
          <li key={String(item.dataKey ?? item.name)} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-400">
              <span
                className="size-2 rounded-[3px]"
                style={{ backgroundColor: item.color ?? item.fill ?? (item.payload?.color as string | undefined) }}
              />
              {item.name}
            </span>
            <span className="font-mono tabular-nums text-slate-100">{formatBRL(Number(item.value ?? 0))}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
