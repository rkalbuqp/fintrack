import { useEffect, useMemo, useState } from 'react';
import { ClipboardPaste, Copy, FileText, Pencil, Plus, Trash2 } from 'lucide-react';
import { cn } from '../../lib/cn';
import { formatBRL, formatDayMonth, formatMonthLabel } from '@shared/format';
import { payslipTotals } from '@shared/finance';
import type { Payslip, Scope } from '@shared/types';
import type { People } from '../../lib/people';
import { Panel } from '../ui/Panel';
import { EmptyState } from '../ui/EmptyState';
import { Badge, Button, IconButton } from '../ui/primitives';

interface PayrollPageProps {
  payslips: Payslip[];
  scope: Scope;
  people: People;
  onNew: () => void;
  onPaste: () => void;
  onEdit: (p: Payslip) => void;
  onDuplicate: (p: Payslip) => void;
  onRemove: (p: Payslip) => void;
}

/** Folha de pagamento: cada holerite com proventos, descontos discriminados, totais e bases. */
export function PayrollPage({ payslips, scope, people, onNew, onPaste, onEdit, onDuplicate, onRemove }: PayrollPageProps) {
  const visible = useMemo(
    () => [...payslips].filter((p) => scope === 'COUPLE' || p.owner === scope).sort((a, b) => b.competence.localeCompare(a.competence)),
    [payslips, scope],
  );
  const [selectedId, setSelectedId] = useState<string | null>(visible[0]?.id ?? null);
  useEffect(() => {
    if (!visible.some((p) => p.id === selectedId)) setSelectedId(visible[0]?.id ?? null);
  }, [visible, selectedId]);
  const selected = visible.find((p) => p.id === selectedId) ?? null;

  const actions = (
    <>
      <Button size="sm" icon={ClipboardPaste} onClick={onPaste}>
        Colar holerite
      </Button>
      <Button size="sm" variant="primary" icon={Plus} onClick={onNew}>
        Novo holerite
      </Button>
    </>
  );

  if (visible.length === 0) {
    return (
      <Panel title="Folha de pagamento" subtitle="Holerites com todas as rubricas" icon={FileText} action={actions}>
        <EmptyState
          icon={FileText}
          title="Nenhum holerite cadastrado"
          description="Cole o texto do PDF do demonstrativo (Ctrl+A, Ctrl+C no PDF) ou preencha as rubricas. O líquido entra sozinho como receita do mês e se repete nos meses seguintes até chegar um novo holerite."
          action={actions}
        />
      </Panel>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <Panel title="Holerites" subtitle={`${visible.length} ${visible.length === 1 ? 'competência' : 'competências'}`} icon={FileText} className="lg:col-span-4" bodyClassName="p-2" action={<IconButton icon={Plus} label="Novo holerite" onClick={onNew} />}>
        <ul className="space-y-1">
          {visible.map((p) => {
            const t = payslipTotals(p);
            return (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(p.id)}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors',
                    p.id === selectedId ? 'bg-slate-800/70' : 'hover:bg-slate-800/40',
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-slate-100">{formatMonthLabel(p.competence)}</span>
                    <span className="block truncate text-[11px] text-slate-500">
                      {scope === 'COUPLE' ? `${people.name(p.owner)} · ` : ''}
                      {p.employer}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block font-mono text-sm tabular-nums text-emerald-300">{formatBRL(t.net)}</span>
                    <span className="block text-[10px] text-slate-500">líquido</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="p-2 pt-3">
          <Button size="sm" variant="ghost" icon={ClipboardPaste} onClick={onPaste} className="w-full">
            Colar texto de um holerite
          </Button>
        </div>
      </Panel>

      {selected && <PayslipDetail payslip={selected} people={people} onEdit={onEdit} onDuplicate={onDuplicate} onRemove={onRemove} />}
    </div>
  );
}

function PayslipDetail({
  payslip,
  people,
  onEdit,
  onDuplicate,
  onRemove,
}: {
  payslip: Payslip;
  people: People;
  onEdit: (p: Payslip) => void;
  onDuplicate: (p: Payslip) => void;
  onRemove: (p: Payslip) => void;
}) {
  const totals = payslipTotals(payslip);
  const earnings = payslip.items.filter((i) => i.type === 'earning');
  const deductions = payslip.items.filter((i) => i.type === 'deduction');

  return (
    <Panel
      title={`Demonstrativo · ${formatMonthLabel(payslip.competence)}`}
      subtitle={`${payslip.employer}${payslip.role ? ` · ${payslip.role}` : ''}`}
      icon={FileText}
      className="lg:col-span-8"
      action={
        <>
          <Button size="sm" variant="ghost" icon={Copy} onClick={() => onDuplicate(payslip)}>
            Próxima competência
          </Button>
          <IconButton icon={Pencil} label="Editar holerite" onClick={() => onEdit(payslip)} />
          <IconButton icon={Trash2} label="Excluir holerite" onClick={() => onRemove(payslip)} />
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap gap-2 text-xs">
          <Badge>{people.name(payslip.owner)}</Badge>
          <Badge tone="emerald">Pagamento disponível em {formatDayMonth(payslip.paymentDate)}/{payslip.paymentDate.slice(0, 4)}</Badge>
          {payslip.projectForward && <Badge tone="sky">Repete o líquido nos próximos meses</Badge>}
          {payslip.notes && <Badge tone="amber">{payslip.notes}</Badge>}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <ItemsTable title="Proventos" items={earnings} tone="emerald" total={totals.earnings} totalLabel="Total de proventos" />
          <ItemsTable title="Descontos" items={deductions} tone="rose" total={totals.deductions} totalLabel="Total de descontos" />
        </div>

        <div className="flex flex-col items-start justify-between gap-2 rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.07] px-5 py-4 sm:flex-row sm:items-center">
          <span className="text-sm font-medium text-emerald-200">Líquido a receber</span>
          <span className="font-mono text-2xl font-semibold tabular-nums text-emerald-300">{formatBRL(totals.net)}</span>
        </div>

        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Base label="Salário base" value={payslip.baseSalary} />
          <Base label="Base cálc. FGTS" value={payslip.fgtsBase} />
          <Base label="FGTS do mês" value={payslip.fgtsMonth} hint="informativo, não desconta" />
          <Base label="Base cálc. IRRF" value={payslip.irrfBase} />
        </dl>
      </div>
    </Panel>
  );
}

function ItemsTable({
  title,
  items,
  tone,
  total,
  totalLabel,
}: {
  title: string;
  items: Payslip['items'];
  tone: 'emerald' | 'rose';
  total: number;
  totalLabel: string;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-800/80">
      <p className={cn('border-b border-slate-800/80 px-3 py-2 text-xs font-semibold uppercase tracking-wide', tone === 'emerald' ? 'text-emerald-300' : 'text-rose-300')}>
        {title}
      </p>
      {items.length === 0 ? (
        <p className="px-3 py-4 text-xs text-slate-500">Nenhuma rubrica.</p>
      ) : (
        <table className="w-full text-xs">
          <tbody className="divide-y divide-slate-800/60">
            {items.map((i, idx) => (
              <tr key={`${i.code}-${idx}`}>
                <td className="w-14 px-3 py-2 font-mono text-slate-500">{i.code}</td>
                <td className="px-1 py-2 text-slate-200">{i.description}</td>
                <td className="whitespace-nowrap px-3 py-2 text-right font-mono tabular-nums text-slate-100">{formatBRL(i.amount)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-slate-900/50">
              <td colSpan={2} className="px-3 py-2 font-medium text-slate-400">
                {totalLabel}
              </td>
              <td className={cn('whitespace-nowrap px-3 py-2 text-right font-mono font-semibold tabular-nums', tone === 'emerald' ? 'text-emerald-300' : 'text-rose-300')}>
                {formatBRL(total)}
              </td>
            </tr>
          </tfoot>
        </table>
      )}
    </div>
  );
}

function Base({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="rounded-xl border border-slate-800/80 bg-slate-900/30 px-3 py-2.5">
      <dt className="text-[11px] text-slate-500">{label}</dt>
      <dd className="mt-0.5 font-mono text-sm tabular-nums text-slate-200">{formatBRL(value)}</dd>
      {hint && <dd className="text-[10px] text-slate-600">{hint}</dd>}
    </div>
  );
}
