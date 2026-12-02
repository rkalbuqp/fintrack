import { useEffect, useState } from 'react';
import { CalendarClock, CreditCard as CreditCardIcon, Layers, Lock, Pencil, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { formatBRL, formatDayMonth, formatPercent } from '@shared/format';
import type { CardInvoice, InvoiceStatus } from '@shared/types';
import { Panel } from '../ui/Panel';
import { EmptyState } from '../ui/EmptyState';
import { Badge, Button, CategoryIcon, IconButton, Money, ProgressBar } from '../ui/primitives';
import { CreditCardVisual } from './CreditCardVisual';
import type { People } from '../../lib/people';

interface CreditCardsPanelProps {
  invoices: CardInvoice[];
  onAddExpense: (cardId: string) => void;
  onAddCard: () => void;
  onRemoveExpense: (expenseId: string, description: string) => void;
  onRemoveCard: (cardId: string, name: string) => void;
  onEditCard: (cardId: string) => void;
  onEditExpense: (expenseId: string) => void;
  onViewSeries: (expenseId: string) => void;
  people: People;
  showOwner: boolean;
}

const STATUS_BADGE: Record<InvoiceStatus, { label: string; tone: 'emerald' | 'amber' | 'indigo' | 'slate' }> = {
  open: { label: 'Aberta', tone: 'indigo' },
  closed: { label: 'Fechada', tone: 'amber' },
  paid: { label: 'Vencida · liquidada', tone: 'emerald' },
  future: { label: 'Futura', tone: 'slate' },
};

export function CreditCardsPanel({
  invoices,
  onAddExpense,
  onAddCard,
  onRemoveExpense,
  onRemoveCard,
  onEditCard,
  onEditExpense,
  onViewSeries,
  people,
  showOwner,
}: CreditCardsPanelProps) {
  const [selectedId, setSelectedId] = useState<string | null>(invoices[0]?.card.id ?? null);

  useEffect(() => {
    if (!invoices.some((i) => i.card.id === selectedId)) setSelectedId(invoices[0]?.card.id ?? null);
  }, [invoices, selectedId]);

  const selected = invoices.find((i) => i.card.id === selectedId) ?? invoices[0];
  const monthTotal = invoices.reduce((s, i) => s + i.total, 0);

  return (
    <Panel
      title="Cartões de crédito"
      subtitle={invoices.length > 0 ? `Faturas do mês: ${formatBRL(monthTotal)}` : 'Faturas e parcelamentos'}
      icon={CreditCardIcon}
      className="lg:col-span-7"
      bodyClassName="p-0"
      action={<Button size="sm" variant="ghost" icon={Plus} onClick={onAddCard}>Cartão</Button>}
    >
      {invoices.length === 0 || !selected ? (
        <div className="p-5">
          <EmptyState
            icon={CreditCardIcon}
            title="Nenhum cartão cadastrado"
            description="Adicione seus cartões para controlar faturas, parcelas e limite disponível."
            action={
              <Button size="sm" icon={Plus} onClick={onAddCard}>
                Adicionar cartão
              </Button>
            }
          />
        </div>
      ) : (
        <>
          <div className="flex snap-x gap-4 overflow-x-auto px-5 pt-5 pb-4 [scrollbar-width:thin]">
            {invoices.map((inv) => (
              <CreditCardVisual
                key={inv.card.id}
                card={inv.card}
                selected={inv.card.id === selected.card.id}
                onSelect={() => setSelectedId(inv.card.id)}
              />
            ))}
          </div>

          <InvoiceDetails
            invoice={selected}
            onAddExpense={() => onAddExpense(selected.card.id)}
            onRemoveExpense={onRemoveExpense}
            onRemoveCard={() => onRemoveCard(selected.card.id, selected.card.name)}
            onEditCard={() => onEditCard(selected.card.id)}
            onEditExpense={onEditExpense}
            onViewSeries={onViewSeries}
            owner={showOwner ? people.name(selected.card.owner) : null}
          />
        </>
      )}
    </Panel>
  );
}

function InvoiceDetails({
  invoice,
  onAddExpense,
  onRemoveExpense,
  onRemoveCard,
  onEditCard,
  onEditExpense,
  onViewSeries,
  owner,
}: {
  onViewSeries: (expenseId: string) => void;
  owner: string | null;
  invoice: CardInvoice;
  onAddExpense: () => void;
  onRemoveExpense: (expenseId: string, description: string) => void;
  onRemoveCard: () => void;
  onEditCard: () => void;
  onEditExpense: (expenseId: string) => void;
}) {
  const { card } = invoice;
  const used = card.limitTotal - card.limitAvailable;
  const usedRatio = card.limitTotal > 0 ? used / card.limitTotal : 0;
  const status = STATUS_BADGE[invoice.status];

  return (
    <div className="border-t border-slate-800/60">
      <div className="grid gap-4 px-5 py-4 sm:grid-cols-[1.2fr_1fr]">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-xs text-slate-500">Fatura do mês{owner ? ` · cartão de ${owner}` : ''}</p>
            <Badge tone={status.tone}>{status.label}</Badge>
          </div>
          <Money value={invoice.total} className="mt-1.5 block text-2xl font-semibold text-slate-50" />
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <Lock size={12} /> Fecha {formatDayMonth(invoice.closingDate)}
            </span>
            <span className="flex items-center gap-1">
              <CalendarClock size={12} /> Vence {formatDayMonth(invoice.dueDate)}
            </span>
          </div>
        </div>
        <div className="space-y-2 rounded-xl border border-slate-800/70 bg-slate-900/30 p-3">
          <div className="flex justify-between text-xs">
            <span className="text-slate-500">Limite utilizado</span>
            <span className="font-mono text-slate-400">{formatPercent(usedRatio)}</span>
          </div>
          <ProgressBar value={usedRatio} barClassName="bg-indigo-500" />
          <div className="flex justify-between text-xs">
            <span className="font-mono text-slate-300">{formatBRL(used)}</span>
            <span className="text-slate-500">
              de <span className="font-mono">{formatBRL(card.limitTotal)}</span>
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-slate-800/60 px-5 py-2.5">
        <p className="text-xs font-medium text-slate-400">
          Lançamentos <span className="text-slate-600">({invoice.items.length})</span>
        </p>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" icon={Plus} onClick={onAddExpense}>
            Compra
          </Button>
          <IconButton icon={Pencil} label={`Editar cartão ${card.name}`} onClick={onEditCard} />
          <IconButton icon={Trash2} label={`Remover cartão ${card.name}`} onClick={onRemoveCard} />
        </div>
      </div>

      {invoice.items.length === 0 ? (
        <div className="px-5 pb-5">
          <EmptyState compact icon={ShoppingBag} title="Fatura sem lançamentos" description="Nenhuma compra ou parcela cai neste mês." />
        </div>
      ) : (
        <ul className="max-h-[260px] divide-y divide-slate-800/40 overflow-y-auto pb-2">
          {invoice.items.map((item) => (
            <li key={`${item.expense.id}-${item.installmentNumber}`} className="group flex items-center gap-3 px-5 py-2.5 hover:bg-slate-800/25">
              <CategoryIcon category={item.expense.category} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-slate-200">{item.expense.description}</p>
                <p className="text-[11px] text-slate-500">
                  {item.expense.shared ? 'Conjunta · ' : 'Pessoal · '}Compra em {formatDayMonth(item.expense.purchaseDate)}
                  {item.expense.installmentsCount > 1 && (
                    <> · total <span className="font-mono">{formatBRL(item.expense.amountTotal)}</span></>
                  )}
                </p>
              </div>
              {item.expense.installmentsCount > 1 ? (
                <button type="button" onClick={() => onViewSeries(item.expense.id)} title="Ver parcelamento completo">
                  <Badge tone="indigo" className="font-mono">
                    {item.installmentNumber}/{item.expense.installmentsCount}
                  </Badge>
                </button>
              ) : (
                <Badge>à vista</Badge>
              )}
              <Money value={item.amount} className="w-24 text-right text-sm text-slate-100" />
              <div className="flex shrink-0 items-center transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                {item.expense.installmentsCount > 1 && (
                  <IconButton icon={Layers} label={`Ver parcelamento de ${item.expense.description}`} onClick={() => onViewSeries(item.expense.id)} />
                )}
                <IconButton icon={Pencil} label={`Editar compra ${item.expense.description}`} onClick={() => onEditExpense(item.expense.id)} />
                <IconButton
                  icon={Trash2}
                  label={`Excluir compra ${item.expense.description}`}
                  onClick={() => onRemoveExpense(item.expense.id, item.expense.description)}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
