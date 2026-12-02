import { useState, type FormEvent } from 'react';
import { Plus, TriangleAlert, Trash2 } from 'lucide-react';
import { cn } from '../../lib/cn';
import { formatBRL, parseMoneyInput, roundMoney } from '@shared/format';
import { parsePayslipText } from '@shared/payslipParser';
import type { MonthKey, PayslipInput, Person } from '@shared/types';
import type { People } from '../../lib/people';
import { Dialog } from '../ui/Dialog';
import { Button, IconButton } from '../ui/primitives';
import { Field, MoneyInput, Segmented, TextInput, Toggle } from '../modal/fields';

const moneyText = (v: number) => (v ? v.toFixed(2).replace('.', ',') : '');

interface Row {
  key: number;
  code: string;
  description: string;
  type: 'earning' | 'deduction';
  amount: string;
}

export interface PayslipDraft {
  id?: string;
  input: PayslipInput;
  warnings?: string[];
}

interface PayslipEditorProps {
  draft: PayslipDraft | null;
  people: People;
  onClose: () => void;
  onSave: (input: PayslipInput, id?: string) => Promise<unknown>;
}

/** Editor de holerite: rubricas discriminadas com totais ao vivo, bases e competência. */
export function PayslipEditor({ draft, people, onClose, onSave }: PayslipEditorProps) {
  if (!draft) return null;
  return <EditorBody key={draft.id ?? `new-${draft.input.competence}`} draft={draft} people={people} onClose={onClose} onSave={onSave} />;
}

let rowKey = 0;

function EditorBody({ draft, people, onClose, onSave }: PayslipEditorProps & { draft: PayslipDraft }) {
  const d = draft.input;
  const [owner, setOwner] = useState<Person>(d.owner);
  const [employer, setEmployer] = useState(d.employer);
  const [role, setRole] = useState(d.role);
  const [competence, setCompetence] = useState<string>(d.competence);
  const [paymentDate, setPaymentDate] = useState(d.paymentDate);
  const [baseSalary, setBaseSalary] = useState(moneyText(d.baseSalary));
  const [fgtsBase, setFgtsBase] = useState(moneyText(d.fgtsBase));
  const [fgtsMonth, setFgtsMonth] = useState(moneyText(d.fgtsMonth));
  const [irrfBase, setIrrfBase] = useState(moneyText(d.irrfBase));
  const [projectForward, setProjectForward] = useState(d.projectForward);
  const [rows, setRows] = useState<Row[]>(() =>
    (d.items.length ? d.items : [{ code: '5', description: 'SALARIO', type: 'earning' as const, amount: 0 }]).map((i) => ({
      key: (rowKey += 1),
      code: i.code,
      description: i.description,
      type: i.type,
      amount: moneyText(i.amount),
    })),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const num = (s: string) => {
    const v = parseMoneyInput(s);
    return Number.isFinite(v) ? v : 0;
  };
  const earnings = roundMoney(rows.filter((r) => r.type === 'earning').reduce((a, r) => a + num(r.amount), 0));
  const deductions = roundMoney(rows.filter((r) => r.type === 'deduction').reduce((a, r) => a + num(r.amount), 0));
  const net = roundMoney(earnings - deductions);

  const update = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const addRow = (type: Row['type']) => setRows((rs) => [...rs, { key: (rowKey += 1), code: '', description: '', type, amount: '' }]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const items = rows
      .filter((r) => r.description.trim() || num(r.amount) > 0)
      .map((r) => ({ code: r.code.trim() || '-', description: r.description.trim().toUpperCase(), type: r.type, amount: roundMoney(num(r.amount)), quantity: null }));
    if (!employer.trim()) return setError('Informe a empresa.');
    if (!/^\d{4}-\d{2}$/.test(competence)) return setError('Informe a competência.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(paymentDate)) return setError('Informe a data de pagamento.');
    if (items.some((i) => !i.description || i.amount <= 0)) return setError('Toda rubrica precisa de descrição e valor.');
    if (earnings <= 0) return setError('Inclua ao menos um provento (ex.: salário).');
    setSaving(true);
    setError(null);
    try {
      await onSave(
        {
          owner,
          employer: employer.trim(),
          role: role.trim(),
          competence: competence as MonthKey,
          paymentDate,
          baseSalary: num(baseSalary),
          fgtsBase: num(fgtsBase),
          fgtsMonth: num(fgtsMonth),
          irrfBase: num(irrfBase),
          projectForward,
          notes: d.notes ?? null,
          items,
        },
        draft.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar.');
      setSaving(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={draft.id ? 'Editar holerite' : 'Novo holerite'}
      description="Cada rubrica fica registrada; o líquido entra como receita CLT no mês do pagamento."
      size="lg"
      footer={
        <>
          <span className="mr-auto font-mono text-sm tabular-nums text-emerald-300">Líquido {formatBRL(net)}</span>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" type="submit" form="payslip-form" disabled={saving}>
            {saving ? 'Salvando…' : 'Salvar holerite'}
          </Button>
        </>
      }
    >
      <form id="payslip-form" onSubmit={submit} className="space-y-4" noValidate>
        {(draft.warnings?.length ?? 0) > 0 && (
          <div className="space-y-1 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-3 text-xs text-amber-200">
            {draft.warnings!.map((w) => (
              <p key={w} className="flex gap-1.5">
                <TriangleAlert size={13} className="mt-0.5 shrink-0" /> {w}
              </p>
            ))}
          </div>
        )}
        {error && <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200">{error}</p>}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-slate-400">De quem é</span>
            <Segmented value={owner} onChange={setOwner} options={[{ value: 'USER', label: people.name('USER') }, { value: 'SPOUSE', label: people.name('SPOUSE') }]} />
          </div>
          <Field label="Empresa">
            <TextInput value={employer} onChange={(e) => setEmployer(e.target.value)} placeholder="Ex.: GLOBO COMUNICAÇÃO E PARTICIPAÇÕES S/A" />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Cargo">
            <TextInput value={role} onChange={(e) => setRole(e.target.value)} placeholder="8083-DESENVOLVEDOR I" />
          </Field>
          <Field label="Competência">
            <TextInput type="month" value={competence} onChange={(e) => setCompetence(e.target.value)} />
          </Field>
          <Field label="Pagamento disponível em">
            <TextInput type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
          </Field>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-800/80">
          <div className="grid grid-cols-[70px_1fr_118px_120px_36px] gap-2 border-b border-slate-800/80 bg-slate-900/50 px-3 py-2 text-[11px] font-medium text-slate-500">
            <span>Código</span>
            <span>Descrição</span>
            <span>Tipo</span>
            <span className="text-right">Valor</span>
            <span />
          </div>
          <div className="divide-y divide-slate-800/50">
            {rows.map((r) => (
              <div key={r.key} className="grid grid-cols-[70px_1fr_118px_120px_36px] items-center gap-2 px-3 py-1.5">
                <input
                  value={r.code}
                  onChange={(e) => update(r.key, { code: e.target.value })}
                  className="h-8 rounded-lg border border-slate-800 bg-[#0E1118] px-2 font-mono text-xs text-slate-200"
                  aria-label="Código"
                />
                <input
                  value={r.description}
                  onChange={(e) => update(r.key, { description: e.target.value })}
                  className="h-8 rounded-lg border border-slate-800 bg-[#0E1118] px-2 text-xs text-slate-200"
                  aria-label="Descrição"
                />
                <select
                  value={r.type}
                  onChange={(e) => update(r.key, { type: e.target.value as Row['type'] })}
                  className={cn('h-8 rounded-lg border border-slate-800 bg-[#0E1118] px-2 text-xs [color-scheme:dark]', r.type === 'earning' ? 'text-emerald-300' : 'text-rose-300')}
                  aria-label="Tipo"
                >
                  <option value="earning">Provento</option>
                  <option value="deduction">Desconto</option>
                </select>
                <input
                  value={r.amount}
                  inputMode="decimal"
                  onChange={(e) => update(r.key, { amount: e.target.value.replace(/[^\d,.]/g, '') })}
                  className="h-8 rounded-lg border border-slate-800 bg-[#0E1118] px-2 text-right font-mono text-xs tabular-nums text-slate-100"
                  aria-label="Valor"
                />
                <IconButton icon={Trash2} label="Remover rubrica" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} />
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-800/80 px-3 py-2">
            <Button size="sm" variant="ghost" icon={Plus} onClick={() => addRow('earning')}>
              Provento
            </Button>
            <Button size="sm" variant="ghost" icon={Plus} onClick={() => addRow('deduction')}>
              Desconto
            </Button>
            <span className="ml-auto text-xs text-slate-500">
              Proventos <span className="font-mono text-emerald-300">{formatBRL(earnings)}</span> · Descontos{' '}
              <span className="font-mono text-rose-300">{formatBRL(deductions)}</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field label="Salário base">
            <MoneyInput value={baseSalary} onChange={setBaseSalary} />
          </Field>
          <Field label="Base cálc. FGTS">
            <MoneyInput value={fgtsBase} onChange={setFgtsBase} />
          </Field>
          <Field label="FGTS do mês" hint="informativo">
            <MoneyInput value={fgtsMonth} onChange={setFgtsMonth} />
          </Field>
          <Field label="Base cálc. IRRF">
            <MoneyInput value={irrfBase} onChange={setIrrfBase} />
          </Field>
        </div>

        <Toggle
          checked={projectForward}
          onChange={setProjectForward}
          label="Repetir o líquido nos próximos meses"
          description="Enquanto não chega o holerite seguinte, o líquido deste aparece como receita prevista."
        />
      </form>
    </Dialog>
  );
}

/** Diálogo para colar o texto do PDF do holerite e preencher o editor. */
export function PastePayslipDialog({
  open,
  onClose,
  onParsed,
}: {
  open: boolean;
  onClose: () => void;
  onParsed: (draft: PayslipDraft) => void;
}) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Colar holerite"
      description="Abra o PDF do demonstrativo, selecione tudo (Ctrl+A), copie (Ctrl+C) e cole aqui."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              if (text.trim().length < 20) return setError('Cole o texto completo do holerite.');
              const parsed = parsePayslipText(text);
              if (parsed.draft.items.length === 0) return setError('Não encontrei rubricas nesse texto. Confira se copiou o demonstrativo inteiro.');
              setError(null);
              setText('');
              onParsed({ input: parsed.draft, warnings: parsed.warnings });
            }}
          >
            Ler holerite
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={12}
          placeholder={'GLOBO COMUNICAÇÃO E PARTICIPAÇÕES S/A\nDemonstrativo de Pagamento … NOVEMBRO/2026\n5 SALARIO 5.150,00   7020 INSS MES 522,50 …'}
          className="w-full rounded-xl border border-slate-700/80 bg-[#0E1118] p-3 font-mono text-xs text-slate-200 placeholder:text-slate-600 focus:border-emerald-500/60 focus:outline-none"
        />
        {error && <p className="text-sm text-rose-300">{error}</p>}
        <p className="text-[11px] text-slate-500">CPF, matrícula e dados bancários do texto são ignorados e não são salvos.</p>
      </div>
    </Dialog>
  );
}
