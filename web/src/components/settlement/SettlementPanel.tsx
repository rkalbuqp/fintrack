import type { ReactNode } from 'react';
import { ArrowRight, BadgeCheck, Copy, HandCoins, Info, RotateCcw, TriangleAlert } from 'lucide-react';
import { cn } from '../../lib/cn';
import { formatBRL, formatMonthLabel } from '@shared/format';
import type { Person, SettlementSummary } from '@shared/types';
import { PERSON_TONE, type People } from '../../lib/people';
import { Panel } from '../ui/Panel';
import { Badge, Button } from '../ui/primitives';

interface SettlementPanelProps {
  settlement: SettlementSummary;
  people: People;
  onRecord: () => void;
  onUndo: () => void;
  onCopy: (amount: number) => void;
  className?: string;
}

/** Acerto do casal: demonstrativo transparente + Pix de quem deve para quem. */
export function SettlementPanel({ settlement, people, onRecord, onUndo, onCopy, className }: SettlementPanelProps) {
  const { transfer, recorded, recordedOutdated, lines, surplus } = settlement;
  const hasData = settlement.totalIncome > 0 || settlement.totalShared > 0;
  const userPct = settlement.userSharePercent;
  const splitLabel = userPct === 50 ? 'metade de cada um' : `${people.name('USER')} ${userPct}% · ${people.name('SPOUSE')} ${100 - userPct}%`;

  return (
    <Panel
      title="Acerto do mês via Pix"
      subtitle={`Sem transferências antecipadas · ${formatMonthLabel(settlement.month)}`}
      icon={HandCoins}
      className={cn('lg:col-span-12', className)}
      action={
        recorded && !recordedOutdated ? (
          <Badge tone="emerald" icon={BadgeCheck}>
            Pix registrado em {new Date(recorded.settledAt).toLocaleDateString('pt-BR')}
          </Badge>
        ) : null
      }
    >
      {!hasData ? (
        <p className="text-sm text-slate-500">
          Cadastre as entradas das duas pessoas e marque as despesas como <span className="text-slate-300">conjuntas</span> para o
          acerto ser calculado.
        </p>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          {/* Resultado */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-cyan-500/20 bg-gradient-to-br from-cyan-500/10 via-transparent to-transparent p-5">
            {transfer ? (
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-cyan-300/80">Pix de acerto</p>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <Avatar person={transfer.from} people={people} />
                  <ArrowRight className="text-cyan-300" size={20} />
                  <Avatar person={transfer.to} people={people} />
                </div>
                <p className="mt-4 text-sm text-slate-300">
                  <strong className="text-slate-50">{people.name(transfer.from)}</strong> envia para{' '}
                  <strong className="text-slate-50">{people.name(transfer.to)}</strong>
                </p>
                <p className="mt-1 font-mono text-3xl font-semibold tabular-nums text-cyan-200">{formatBRL(transfer.amount)}</p>
              </div>
            ) : (
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-emerald-300/80">Pix de acerto</p>
                <p className="mt-3 text-lg font-semibold text-slate-50">Ninguém deve nada neste mês</p>
                <p className="mt-1 text-sm text-slate-400">Cada um já ficou exatamente com a sua parte da sobra.</p>
              </div>
            )}

            {recordedOutdated && recorded && (
              <div className="flex gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-200">
                <TriangleAlert size={14} className="mt-0.5 shrink-0" />
                <span>
                  Os lançamentos mudaram depois do registro ({people.name(recorded.fromPerson)} → {people.name(recorded.toPerson)}{' '}
                  {formatBRL(recorded.amount)}). Confira e atualize.
                </span>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {transfer && (
                <>
                  <Button size="sm" variant="primary" icon={BadgeCheck} onClick={onRecord}>
                    {recorded ? (recordedOutdated ? 'Atualizar registro do Pix' : 'Registrar novamente') : 'Marcar Pix como feito'}
                  </Button>
                  <Button size="sm" icon={Copy} onClick={() => onCopy(transfer.amount)}>
                    Copiar valor
                  </Button>
                </>
              )}
              {recorded && (
                <Button size="sm" variant="ghost" icon={RotateCcw} onClick={onUndo}>
                  Desfazer registro
                </Button>
              )}
            </div>
          </div>

          {/* Demonstrativo */}
          <div className="space-y-3">
            <ol className="space-y-1.5 text-sm">
              <Step n={1} label="Entradas combinadas" value={settlement.totalIncome}>
                {formatBRL(lines.USER.income - settlement.jointIncome * (userPct / 100))} {people.name('USER')} ·{' '}
                {formatBRL(lines.SPOUSE.income - settlement.jointIncome * (1 - userPct / 100))} {people.name('SPOUSE')}
                {settlement.jointIncome > 0 && <> · {formatBRL(settlement.jointIncome)} conjunta</>}
              </Step>
              <Step n={2} label="Despesas conjuntas (pagas + comprometidas)" value={-settlement.totalShared}>
                fixas {formatBRL(settlement.sharedBreakdown.fixed)} · cartões {formatBRL(settlement.sharedBreakdown.cards)} · avulsas{' '}
                {formatBRL(settlement.sharedBreakdown.variable)}
              </Step>
              <Step n={3} label="Sobra líquida do casal" value={surplus} strong />
              <Step n={4} label={`Parte de cada um (${splitLabel})`} value={null}>
                {formatBRL(lines.USER.target)} {people.name('USER')} · {formatBRL(lines.SPOUSE.target)} {people.name('SPOUSE')}
              </Step>
            </ol>

            <div className="overflow-x-auto rounded-xl border border-slate-800/80">
              <table className="w-full min-w-[420px] text-xs">
                <thead className="bg-slate-900/60 text-slate-500">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium" />
                    <th className="px-3 py-2 text-right font-medium">Entradas</th>
                    <th className="px-3 py-2 text-right font-medium">Pagou de conjuntas</th>
                    <th className="px-3 py-2 text-right font-medium">Ficou com</th>
                    <th className="px-3 py-2 text-right font-medium">Parte</th>
                    <th className="px-3 py-2 text-right font-medium">Diferença</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                  {(['USER', 'SPOUSE'] as Person[]).map((p) => {
                    const l = lines[p];
                    return (
                      <tr key={p}>
                        <td className="px-3 py-2 font-sans text-slate-300">{people.name(p)}</td>
                        <td className="px-3 py-2 text-right text-slate-300">{formatBRL(l.income)}</td>
                        <td className="px-3 py-2 text-right text-rose-300">− {formatBRL(l.sharedPaid)}</td>
                        <td className="px-3 py-2 text-right text-slate-200">{formatBRL(l.position)}</td>
                        <td className="px-3 py-2 text-right text-slate-400">{formatBRL(l.target)}</td>
                        <td className={cn('px-3 py-2 text-right', l.difference > 0 ? 'text-amber-300' : l.difference < 0 ? 'text-cyan-300' : 'text-slate-500')}>
                          {l.difference > 0 ? 'envia ' : l.difference < 0 ? 'recebe ' : ''}
                          {formatBRL(Math.abs(l.difference))}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="flex gap-1.5 text-[11px] leading-relaxed text-slate-500">
              <Info size={12} className="mt-0.5 shrink-0" />
              Ninguém precisa transferir nada durante o mês. Cada um paga as contas conjuntas que quiser. Despesas pessoais, VA e VR ficam fora
              do acerto.
            </p>
          </div>
        </div>
      )}
    </Panel>
  );
}

function Avatar({ person, people }: { person: Person; people: People }) {
  return (
    <span className="flex items-center gap-2">
      <span className={cn('grid size-10 place-items-center rounded-full border text-sm font-semibold', PERSON_TONE[person])}>
        {people.initials(person)}
      </span>
      <span className="text-sm font-medium text-slate-200">{people.name(person)}</span>
    </span>
  );
}

function Step({
  n,
  label,
  value,
  strong,
  children,
}: {
  n: number;
  label: string;
  value: number | null;
  strong?: boolean;
  children?: ReactNode;
}) {
  return (
    <li className="flex gap-3 rounded-lg px-1 py-1">
      <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border border-slate-700 font-mono text-[10px] text-slate-400">{n}</span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <span className={cn(strong ? 'font-medium text-slate-100' : 'text-slate-300')}>{label}</span>
          {value !== null && (
            <span className={cn('shrink-0 font-mono tabular-nums', strong ? 'text-base font-semibold text-slate-50' : value < 0 ? 'text-rose-300' : 'text-slate-200')}>
              {value < 0 ? '− ' : ''}
              {formatBRL(Math.abs(value))}
            </span>
          )}
        </div>
        {children && <p className="mt-0.5 text-[11px] text-slate-500">{children}</p>}
      </div>
    </li>
  );
}
