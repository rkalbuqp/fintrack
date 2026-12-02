import { CalendarClock, Check, Clock, Pencil, Plus, Repeat, TriangleAlert, Trash2, Users } from 'lucide-react';
import type { People } from '../../lib/people';
import { cn } from '../../lib/cn';
import { formatBRL, formatDayMonth } from '@shared/format';
import type { FixedExpenseOccurrence } from '@shared/types';
import { Panel } from '../ui/Panel';
import { EmptyState } from '../ui/EmptyState';
import { Badge, Button, CategoryIcon, IconButton, Money, ProgressBar } from '../ui/primitives';

interface FixedExpensesPanelProps {
  items: FixedExpenseOccurrence[];
  onToggle: (id: string) => void;
  onRemove: (item: FixedExpenseOccurrence) => void;
  onEdit: (id: string) => void;
  onAdd: () => void;
  people: People;
  showPayer: boolean;
}

export function FixedExpensesPanel({ items, onToggle, onRemove, onEdit, onAdd, people, showPayer }: FixedExpensesPanelProps) {
  const total = items.reduce((s, i) => s + i.amount, 0);
  const paid = items.filter((i) => i.status === 'paid').reduce((s, i) => s + i.amount, 0);
  const paidCount = items.filter((i) => i.status === 'paid').length;
  const alerts = items.filter((i) => i.alert !== 'none').length;

  return (
    <Panel
      title="Contas fixas"
      subtitle={items.length > 0 ? `${paidCount} de ${items.length} pagas · ordenadas por vencimento` : 'Compromissos mensais'}
      icon={CalendarClock}
      className="lg:col-span-5"
      bodyClassName="p-0"
      action={<IconButton icon={Plus} label="Nova conta fixa" onClick={onAdd} />}
    >
      {items.length === 0 ? (
        <div className="p-5">
          <EmptyState
            icon={CalendarClock}
            title="Nenhuma conta fixa neste mês"
            description="Cadastre aluguel, plano de saúde, internet e outras contas recorrentes para acompanhar o que já foi pago."
            action={
              <Button size="sm" icon={Plus} onClick={onAdd}>
                Adicionar conta fixa
              </Button>
            }
          />
        </div>
      ) : (
        <>
          <div className="space-y-2 border-b border-slate-800/60 px-5 py-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">
                Pago <span className="font-mono text-slate-200">{formatBRL(paid)}</span> de{' '}
                <span className="font-mono text-slate-200">{formatBRL(total)}</span>
              </span>
              {alerts > 0 && (
                <Badge tone="amber" icon={TriangleAlert}>
                  {alerts} {alerts === 1 ? 'alerta' : 'alertas'}
                </Badge>
              )}
            </div>
            <ProgressBar value={total > 0 ? paid / total : 0} />
          </div>

          <ul className="max-h-[540px] divide-y divide-slate-800/50 overflow-y-auto">
            {items.map((item) => (
              <FixedExpenseRow key={item.id} item={item} onToggle={onToggle} onRemove={onRemove} onEdit={onEdit} payer={showPayer ? people.name(item.paidBy) : null} />
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

function FixedExpenseRow({
  item,
  onToggle,
  onRemove,
  onEdit,
  payer,
}: {
  payer: string | null;
  item: FixedExpenseOccurrence;
  onToggle: (id: string) => void;
  onRemove: (item: FixedExpenseOccurrence) => void;
  onEdit: (id: string) => void;
}) {
  const isPaid = item.status === 'paid';

  return (
    <li
      className={cn(
        'group relative flex items-center gap-3 px-5 py-3 transition-colors hover:bg-slate-800/25',
        item.alert === 'overdue' && 'bg-rose-500/[0.04]',
      )}
    >
      {item.alert !== 'none' && (
        <span
          className={cn(
            'absolute inset-y-2 left-0 w-0.5 rounded-r-full',
            item.alert === 'overdue' ? 'bg-rose-500' : 'bg-amber-400',
          )}
        />
      )}

      <div className="flex w-9 shrink-0 flex-col items-center leading-none">
        <span className="font-mono text-base font-semibold tabular-nums text-slate-200">
          {String(item.dueDay).padStart(2, '0')}
        </span>
        <span className="mt-1 text-[10px] uppercase tracking-wider text-slate-600">dia</span>
      </div>

      <CategoryIcon category={item.category} size="sm" />

      <div className="min-w-0 flex-1">
        <p className={cn('truncate text-sm font-medium', isPaid ? 'text-slate-400 line-through decoration-slate-600' : 'text-slate-100')}>
          {item.name}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <DueBadge item={item} />
          {item.autoRenew ? <Badge icon={Repeat}>Mensal</Badge> : <Badge>Pontual</Badge>}
          {item.shared ? <Badge tone="sky" icon={Users}>Conjunta</Badge> : <Badge>Pessoal</Badge>}
          {payer && <span className="text-[11px] text-slate-500">paga: {payer}</span>}
        </div>
      </div>

      <Money value={item.amount} className={cn('text-sm', isPaid ? 'text-slate-500' : 'text-slate-100')} />

      <button
        type="button"
        role="switch"
        aria-checked={isPaid}
        aria-label={isPaid ? `Marcar ${item.name} como pendente` : `Marcar ${item.name} como paga`}
        onClick={() => onToggle(item.id)}
        className={cn(
          'relative flex h-7 w-[76px] shrink-0 items-center justify-center gap-1 rounded-lg border text-[11px] font-semibold transition-all duration-200 active:scale-95',
          isPaid
            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
            : 'border-slate-700 bg-slate-800/40 text-slate-400 hover:border-slate-500 hover:text-slate-200',
        )}
      >
        {isPaid ? <Check size={12} strokeWidth={3} /> : <Clock size={12} />}
        {isPaid ? 'Pago' : 'Pendente'}
      </button>

      <div className="flex shrink-0 items-center opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
        <IconButton icon={Pencil} label={`Editar ${item.name}`} onClick={() => onEdit(item.id)} />
        <IconButton icon={Trash2} label={`Remover ${item.name}`} onClick={() => onRemove(item)} />
      </div>
    </li>
  );
}

function DueBadge({ item }: { item: FixedExpenseOccurrence }) {
  if (item.status === 'paid') return <Badge tone="emerald">Quitada</Badge>;
  if (item.alert === 'overdue') {
    const days = Math.abs(item.daysUntilDue);
    return (
      <Badge tone="rose" icon={TriangleAlert}>
        Vencida há {days} {days === 1 ? 'dia' : 'dias'}
      </Badge>
    );
  }
  if (item.alert === 'due-soon') {
    const label = item.daysUntilDue === 0 ? 'Vence hoje' : item.daysUntilDue === 1 ? 'Vence amanhã' : `Vence em ${item.daysUntilDue} dias`;
    return (
      <Badge tone="amber" icon={Clock}>
        {label}
      </Badge>
    );
  }
  return <Badge>Vence {formatDayMonth(item.dueDate)}</Badge>;
}
