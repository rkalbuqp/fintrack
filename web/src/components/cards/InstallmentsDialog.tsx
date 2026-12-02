import { useState } from 'react';
import { Check, Pencil, Trash2 } from 'lucide-react';
import { cn } from '../../lib/cn';
import { formatBRL, formatMonthLabel, parseMoneyInput, roundMoney } from '@shared/format';
import { invoiceDates } from '@shared/finance';
import type { CardExpenseRecord, CardInstallment, CreditCardRecord, ISODate } from '@shared/types';
import { Dialog } from '../ui/Dialog';
import { Badge, Button, IconButton } from '../ui/primitives';

interface InstallmentsDialogProps {
  expense: CardExpenseRecord | null;
  card: CreditCardRecord | null;
  installments: CardInstallment[];
  today: ISODate;
  onClose: () => void;
  onUpdate: (installmentId: string, amount: number) => Promise<unknown>;
  onDelete: (installment: CardInstallment) => void;
  onEditPurchase: () => void;
  onDeleteSeries: () => void;
}

/** Parcelamento completo de uma compra: cada parcela gerada no seu mês, com edição e exclusão. */
export function InstallmentsDialog({ expense, card, installments, today, onClose, onUpdate, onDelete, onEditPurchase, onDeleteSeries }: InstallmentsDialogProps) {
  const [editing, setEditing] = useState<string | null>(null);
  const [value, setValue] = useState('');
  if (!expense || !card) return null;
  const total = roundMoney(installments.reduce((a, i) => a + i.amount, 0));
  const remaining = roundMoney(installments.filter((i) => invoiceDates(card, i.dueMonth).dueDate >= today).reduce((a, i) => a + i.amount, 0));

  return (
    <Dialog
      open
      onClose={onClose}
      title={expense.description}
      description={`${card.name} •••• ${card.last4Digits} · ${expense.installmentsCount}x · total ${formatBRL(expense.amountTotal)}`}
      footer={
        <>
          <Button variant="ghost" icon={Trash2} className="mr-auto text-rose-300" onClick={onDeleteSeries}>
            Excluir compra
          </Button>
          <Button icon={Pencil} onClick={onEditPurchase}>
            Editar compra
          </Button>
          <Button variant="primary" onClick={onClose}>
            Fechar
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2 text-xs">
          <Badge tone="indigo">Parcelas geradas: {installments.length}</Badge>
          <Badge>Soma {formatBRL(total)}</Badge>
          <Badge tone="amber">A pagar {formatBRL(remaining)}</Badge>
        </div>
        <ul className="divide-y divide-slate-800/60 overflow-hidden rounded-xl border border-slate-800/80">
          {installments.map((i) => {
            const due = invoiceDates(card, i.dueMonth).dueDate;
            const paid = due < today;
            return (
              <li key={i.id} className="flex items-center gap-3 px-3 py-2.5">
                <span className="w-12 font-mono text-xs text-indigo-300">
                  {i.number}/{expense.installmentsCount}
                </span>
                <span className="flex-1 text-sm text-slate-200">{formatMonthLabel(i.dueMonth)}</span>
                <Badge tone={paid ? 'emerald' : 'slate'}>{paid ? 'Fatura vencida' : 'Em aberto'}</Badge>
                {editing === i.id ? (
                  <span className="flex items-center gap-1">
                    <input
                      autoFocus
                      value={value}
                      inputMode="decimal"
                      onChange={(e) => setValue(e.target.value.replace(/[^\d,.]/g, ''))}
                      className="h-8 w-24 rounded-lg border border-slate-700 bg-[#0E1118] px-2 text-right font-mono text-xs text-slate-100"
                      aria-label={`Valor da parcela ${i.number}`}
                    />
                    <IconButton
                      icon={Check}
                      label="Salvar valor"
                      onClick={async () => {
                        const amount = parseMoneyInput(value);
                        if (Number.isFinite(amount) && amount > 0) await onUpdate(i.id, roundMoney(amount));
                        setEditing(null);
                      }}
                    />
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(i.id);
                      setValue(i.amount.toFixed(2).replace('.', ','));
                    }}
                    className={cn('w-24 rounded-lg px-2 py-1 text-right font-mono text-sm tabular-nums text-slate-100 hover:bg-slate-800/60')}
                    title="Editar valor desta parcela"
                  >
                    {formatBRL(i.amount)}
                  </button>
                )}
                <IconButton icon={Trash2} label={`Excluir parcela ${i.number}`} onClick={() => onDelete(i)} />
              </li>
            );
          })}
        </ul>
        <p className="text-[11px] text-slate-500">
          As parcelas são criadas automaticamente nos meses seguintes. Ajustes feitos aqui valem só para a parcela; editar a compra gera a série de novo.
        </p>
      </div>
    </Dialog>
  );
}
