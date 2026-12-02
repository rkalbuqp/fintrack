import { Minus, Pencil, Plus, ShoppingCart, Ticket, Utensils } from 'lucide-react';
import { cn } from '../../lib/cn';
import { formatBRL, formatDayMonth } from '@shared/format';
import type { BenefitSummary } from '@shared/types';
import type { People } from '../../lib/people';
import { Panel } from '../ui/Panel';
import { EmptyState } from '../ui/EmptyState';
import { Badge, Button, IconButton, ProgressBar } from '../ui/primitives';

interface BenefitsPanelProps {
  benefits: BenefitSummary[];
  people: People;
  showOwner: boolean;
  onAddWallet: () => void;
  onEditWallet: (walletId: string) => void;
  onCredit: (walletId: string) => void;
  onSpend: (walletId: string) => void;
  className?: string;
}

const ICON = { VA: ShoppingCart, VR: Utensils } as const;
// Âmbar para VA, ciano para VR (fora das cores de receita/despesa).
const TONE = {
  VA: { icon: 'border-amber-500/25 bg-amber-500/10 text-amber-300', bar: 'bg-amber-400' },
  VR: { icon: 'border-cyan-500/25 bg-cyan-500/10 text-cyan-300', bar: 'bg-cyan-400' },
} as const;

/** Carteiras de VA e VR: crédito do mês, consumo e saldo acumulado — fora do saldo da conta. */
export function BenefitsPanel({ benefits, people, showOwner, onAddWallet, onEditWallet, onCredit, onSpend, className }: BenefitsPanelProps) {
  const totalBalance = benefits.reduce((s, b) => s + b.balance, 0);
  return (
    <Panel
      title="VA e VR"
      subtitle={benefits.length > 0 ? `Saldo disponível ${formatBRL(totalBalance)} · separado da conta` : 'Vale-alimentação e vale-refeição'}
      icon={Ticket}
      className={className}
      bodyClassName="space-y-3"
      action={<IconButton icon={Plus} label="Nova carteira VA/VR" onClick={onAddWallet} />}
    >
      {benefits.length === 0 ? (
        <EmptyState
          compact
          icon={Ticket}
          title="Nenhuma carteira de benefício"
          description="Cadastre o VA e o VR de cada um com o valor que cai todo mês."
          action={
            <Button size="sm" icon={Plus} onClick={onAddWallet}>
              Adicionar VA / VR
            </Button>
          }
        />
      ) : (
        benefits.map((b) => (
          <BenefitCard
            key={b.wallet.id}
            benefit={b}
            owner={showOwner ? people.name(b.wallet.owner) : null}
            onEdit={() => onEditWallet(b.wallet.id)}
            onCredit={() => onCredit(b.wallet.id)}
            onSpend={() => onSpend(b.wallet.id)}
          />
        ))
      )}
    </Panel>
  );
}

function BenefitCard({
  benefit,
  owner,
  onEdit,
  onCredit,
  onSpend,
}: {
  benefit: BenefitSummary;
  owner: string | null;
  onEdit: () => void;
  onCredit: () => void;
  onSpend: () => void;
}) {
  const { wallet } = benefit;
  const Icon = ICON[wallet.kind];
  const tone = TONE[wallet.kind];
  const usage = benefit.credited > 0 ? benefit.spent / benefit.credited : benefit.spent > 0 ? 1 : 0;
  const negative = benefit.balance < 0;

  return (
    <div className="group rounded-xl border border-slate-800/80 bg-slate-900/30 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className={cn('grid size-8 shrink-0 place-items-center rounded-lg border', tone.icon)}>
            <Icon size={15} />
          </span>
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 truncate text-sm font-medium text-slate-100">
              {wallet.name}
              <Badge tone={wallet.kind === 'VA' ? 'amber' : 'sky'}>{wallet.kind}</Badge>
            </p>
            <p className="truncate text-[11px] text-slate-500">
              {owner ? `${owner} · ` : ''}
              {wallet.monthlyCredit > 0 ? `${formatBRL(wallet.monthlyCredit)} todo dia ${wallet.creditDay}` : 'Sem crédito automático'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <IconButton icon={Pencil} label={`Editar ${wallet.name}`} onClick={onEdit} className="sm:opacity-0 sm:group-hover:opacity-100" />
          <div className="text-right">
            <p className={cn('font-mono text-lg font-semibold leading-none tabular-nums', negative ? 'text-rose-400' : 'text-slate-50')}>
              {negative ? '− ' : ''}
              {formatBRL(Math.abs(benefit.balance))}
            </p>
            <p className="mt-1 text-[10px] text-slate-500">saldo em {formatDayMonth(benefit.balanceAsOf)}</p>
          </div>
        </div>
      </div>

      <div className="mt-3 space-y-1.5">
        <ProgressBar value={usage} barClassName={usage > 1 ? 'bg-rose-500' : tone.bar} />
        <div className="flex justify-between text-[11px] text-slate-500">
          <span>
            Gasto no mês <span className="font-mono text-slate-300">{formatBRL(benefit.spent)}</span>
          </span>
          <span>
            Crédito no mês <span className="font-mono text-slate-300">{formatBRL(benefit.credited)}</span>
          </span>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button size="sm" icon={Minus} onClick={onSpend}>
          Gasto
        </Button>
        <Button size="sm" icon={Plus} onClick={onCredit}>
          Crédito extra
        </Button>
      </div>
    </div>
  );
}
