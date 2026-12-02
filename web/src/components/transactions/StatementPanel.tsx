import { useMemo, useState } from 'react';
import { ArrowRightLeft, Inbox, Pencil, Plus, Search, Trash2, Undo2 } from 'lucide-react';
import { cn } from '../../lib/cn';
import { formatBRL, formatLongDate } from '@shared/format';
import { getCategory } from '../../lib/categories';
import type { StatementEntry } from '@shared/types';
import { Panel } from '../ui/Panel';
import { EmptyState } from '../ui/EmptyState';
import { Badge, Button, CategoryIcon, IconButton, Money } from '../ui/primitives';
import type { People } from '../../lib/people';

type Filter = 'all' | 'in' | 'out' | 'card' | 'shared' | 'benefit';

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'in', label: 'Entradas' },
  { id: 'out', label: 'Saídas' },
  { id: 'card', label: 'Cartão' },
  { id: 'shared', label: 'Conjuntas' },
  { id: 'benefit', label: 'VA/VR' },
];

interface StatementPanelProps {
  entries: StatementEntry[];
  onRemove: (entry: StatementEntry) => void;
  onEdit: (entry: StatementEntry) => void;
  onNewEntry: () => void;
  className?: string;
  people: People;
  showPerson: boolean;
}

export function StatementPanel({ entries, onRemove, onEdit, onNewEntry, className, people, showPerson }: StatementPanelProps) {
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('pt-BR');
    return entries.filter((e) => {
      if (filter === 'in' && e.sign !== 1) return false;
      if (filter === 'out' && (e.sign !== -1 || e.kind === 'card' || e.kind === 'benefit')) return false;
      if (filter === 'card' && e.kind !== 'card') return false;
      if (filter === 'shared' && !e.shared) return false;
      if (filter === 'benefit' && e.kind !== 'benefit') return false;
      if (!q) return true;
      return [e.description, e.detail, getCategory(e.category).label, ...e.tags, people.name(e.person)].some((s) =>
        s.toLocaleLowerCase('pt-BR').includes(q),
      );
    });
  }, [entries, filter, query, people]);

  const groups = useMemo(() => {
    const map = new Map<string, StatementEntry[]>();
    filtered.forEach((e) => map.set(e.date, [...(map.get(e.date) ?? []), e]));
    return [...map.entries()];
  }, [filtered]);

  const totals = useMemo(
    () =>
      filtered.reduce(
        (acc, e) => (e.sign === 1 ? { ...acc, in: acc.in + e.amount } : { ...acc, out: acc.out + e.amount }),
        { in: 0, out: 0 },
      ),
    [filtered],
  );

  return (
    <Panel
      title="Extrato do mês"
      subtitle="Receitas, gastos avulsos, contas pagas e parcelas de cartão"
      icon={ArrowRightLeft}
      className={className ?? 'lg:col-span-12'}
      bodyClassName="p-0"
    >
      <div className="flex flex-col gap-3 border-b border-slate-800/60 px-5 py-3 md:flex-row md:items-center">
        <div className="flex gap-1 rounded-xl border border-slate-800/80 bg-slate-900/50 p-1" role="tablist">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={cn(
                'h-7 rounded-lg px-3 text-xs font-medium transition-colors',
                filter === f.id ? 'bg-slate-700/70 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        <label className="relative flex-1 md:max-w-xs">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar descrição, categoria, VA, VR…"
            className="h-9 w-full rounded-xl border border-slate-800/80 bg-slate-900/50 pl-9 pr-3 text-sm text-slate-200 placeholder:text-slate-600 focus:border-emerald-500/50 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
        </label>

        <div className="flex items-center gap-4 text-xs md:ml-auto">
          <span className="text-slate-500">
            Entradas <span className="font-mono text-emerald-400">{formatBRL(totals.in)}</span>
          </span>
          <span className="text-slate-500">
            Saídas <span className="font-mono text-rose-400">{formatBRL(totals.out)}</span>
          </span>
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="p-5">
          <EmptyState
            icon={Inbox}
            title="Mês sem lançamentos"
            description="Comece registrando sua primeira receita ou despesa. Use a tecla N a qualquer momento."
            action={
              <Button size="sm" variant="primary" icon={Plus} onClick={onNewEntry}>
                Novo lançamento
              </Button>
            }
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-5">
          <EmptyState compact icon={Search} title="Nada encontrado" description="Ajuste o filtro ou o termo de busca." />
        </div>
      ) : (
        <div className="max-h-[520px] overflow-y-auto">
          {groups.map(([date, items]) => (
            <section key={date}>
              <h3 className="sticky top-0 z-10 border-b border-slate-800/40 bg-[#10131B]/95 px-5 py-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-500 backdrop-blur">
                {formatLongDate(date)}
              </h3>
              <ul className="divide-y divide-slate-800/40">
                {items.map((entry) => (
                  <StatementRow key={entry.key} entry={entry} onRemove={onRemove} onEdit={onEdit} person={showPerson ? people.name(entry.person) : null} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Panel>
  );
}

const KIND_BADGE: Record<StatementEntry['kind'], { label: string; tone: 'emerald' | 'rose' | 'indigo' | 'slate' }> = {
  income: { label: 'Receita', tone: 'emerald' },
  expense: { label: 'Despesa', tone: 'rose' },
  card: { label: 'Cartão', tone: 'indigo' },
  fixed: { label: 'Conta fixa', tone: 'slate' },
  benefit: { label: 'Benefício', tone: 'slate' },
};

function StatementRow({
  entry,
  onRemove,
  onEdit,
  person,
}: {
  person: string | null;
  entry: StatementEntry;
  onRemove: (entry: StatementEntry) => void;
  onEdit: (entry: StatementEntry) => void;
}) {
  const badge = KIND_BADGE[entry.kind];
  const isIncomeKind = entry.sign === 1;
  const isAuto = entry.ref.type === 'benefitAuto';
  const removeLabel =
    entry.kind === 'fixed' ? `Marcar ${entry.description} como pendente` : `Excluir ${entry.description}`;

  return (
    <li className="group flex items-center gap-3 px-5 py-3 transition-colors hover:bg-slate-800/25">
      <CategoryIcon category={entry.category} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-100">{entry.description}</p>
        <p className="mt-0.5 truncate text-xs text-slate-500">
          {person ? `${person} · ` : ''}
          {getCategory(entry.category).label} · {entry.detail}
        </p>
      </div>
      <div className="hidden items-center gap-1.5 sm:flex">
        {entry.pending && <Badge tone="amber">{isIncomeKind ? 'A receber' : 'Agendado'}</Badge>}
        {entry.tags.filter((t) => t !== badge.label).map((tag) => (
          <Badge key={tag} tone={tag === 'Conjunta' ? 'sky' : tag === 'VA' ? 'amber' : tag === 'VR' ? 'sky' : 'slate'}>
            {tag}
          </Badge>
        ))}
        <Badge tone={badge.tone}>{badge.label}</Badge>
      </div>
      <Money
        value={entry.amount}
        sign={entry.sign}
        tone="auto"
        className={cn('w-32 text-right text-sm font-medium', entry.pending && 'opacity-60')}
      />
      <div className="flex shrink-0 items-center transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
        <IconButton icon={Pencil} label={`Editar ${entry.description}`} onClick={() => onEdit(entry)} />
        {!isAuto && <IconButton icon={entry.kind === 'fixed' ? Undo2 : Trash2} label={removeLabel} onClick={() => onRemove(entry)} />}
      </div>
    </li>
  );
}
