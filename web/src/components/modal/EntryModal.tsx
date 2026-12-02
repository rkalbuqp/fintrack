import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  CalendarClock,
  CreditCard as CreditCardIcon,
  FileText,
  Landmark,
  Minus,
  Plus,
  QrCode,
  ShoppingCart,
  Ticket,
  Trash2,
  TriangleAlert,
  Utensils,
  WalletCards,
} from 'lucide-react';
import { cn } from '../../lib/cn';
import { addMonths, currentMonthKey, dateInMonth, formatBRL, formatMonthLabel, parseMoneyInput, roundMoney, todayISO } from '@shared/format';
import { firstDueMonth, splitInstallments } from '@shared/finance';
import type {
  BenefitKind,
  BenefitTransaction,
  BenefitTransactionInput,
  BenefitWallet,
  BenefitWalletInput,
  CardBrand,
  CardExpenseInput,
  CardExpenseRecord,
  CategoryId,
  CreditCard,
  CreditCardInput,
  CreditCardRecord,
  FixedExpenseInput,
  FixedExpenseRecord,
  IncomeInput,
  IncomeKind,
  IncomeRecord,
  MonthKey,
  Owner,
  PaymentMethod,
  Person,
  Transaction,
  TransactionInput,
} from '@shared/types';
import type { FinanceActions } from '../../hooks/useFinanceStore';
import type { People } from '../../lib/people';
import { Dialog } from '../ui/Dialog';
import { Button } from '../ui/primitives';
import { CreditCardVisual } from '../cards/CreditCardVisual';
import { CategoryPicker, Field, MoneyInput, Segmented, SelectInput, TextInput, Toggle } from './fields';

/* ------------------------------------------------------------------ */
/* Estado do modal                                                      */
/* ------------------------------------------------------------------ */

export type EntryMode = 'income' | 'expense' | 'fixed' | 'card-expense' | 'new-card' | 'wallet' | 'benefit';

export type EntryRequest =
  | { mode: 'income'; editing?: IncomeRecord }
  | { mode: 'expense'; editing?: Transaction }
  | { mode: 'fixed'; editing?: FixedExpenseRecord }
  | { mode: 'card-expense'; editing?: CardExpenseRecord; cardId?: string }
  | { mode: 'new-card'; editing?: CreditCardRecord }
  | { mode: 'wallet'; editing?: BenefitWallet; kind?: BenefitKind }
  | { mode: 'benefit'; editing?: BenefitTransaction; walletId?: string; kind?: 'credit' | 'debit' };

interface EntryModalProps {
  request: EntryRequest | null;
  month: MonthKey;
  defaultPerson: Person;
  people: People;
  cards: CreditCard[];
  wallets: BenefitWallet[];
  actions: FinanceActions;
  onRequestChange: (request: EntryRequest) => void;
  onClose: () => void;
  onSaved: (message: string) => void;
  onDeleteWallet: (wallet: BenefitWallet) => void;
}

const MODES: Array<{ id: EntryMode; label: string; icon: typeof Plus }> = [
  { id: 'expense', label: 'Despesa', icon: ArrowDownRight },
  { id: 'income', label: 'Receita', icon: ArrowUpRight },
  { id: 'fixed', label: 'Conta fixa', icon: CalendarClock },
  { id: 'card-expense', label: 'Compra parcelada', icon: CreditCardIcon },
  { id: 'benefit', label: 'VA / VR', icon: Ticket },
  { id: 'new-card', label: 'Novo cartão', icon: WalletCards },
];

const TITLES: Record<EntryMode, { edit: string; submit: string; saved: string; updated: string }> = {
  income: { edit: 'Editar receita', submit: 'Salvar receita', saved: 'Receita registrada', updated: 'Receita atualizada' },
  expense: { edit: 'Editar despesa', submit: 'Salvar despesa', saved: 'Despesa registrada', updated: 'Despesa atualizada' },
  fixed: { edit: 'Editar conta fixa', submit: 'Salvar conta', saved: 'Conta fixa adicionada', updated: 'Conta fixa atualizada' },
  'card-expense': { edit: 'Editar compra', submit: 'Lançar compra', saved: 'Compra lançada no cartão', updated: 'Compra atualizada' },
  'new-card': { edit: 'Editar cartão', submit: 'Salvar cartão', saved: 'Cartão adicionado', updated: 'Cartão atualizado' },
  wallet: { edit: 'Editar carteira VA/VR', submit: 'Salvar carteira', saved: 'Carteira criada', updated: 'Carteira atualizada' },
  benefit: { edit: 'Editar lançamento VA/VR', submit: 'Salvar', saved: 'Lançamento no benefício registrado', updated: 'Lançamento atualizado' },
};

const FORM_ID = 'entry-form';

function defaultDate(month: MonthKey): string {
  const today = todayISO();
  if (month === currentMonthKey()) return today;
  return dateInMonth(month, Number(today.slice(8, 10)));
}

export function EntryModal(props: EntryModalProps) {
  const { request, month, defaultPerson, people, cards, wallets, actions, onRequestChange, onClose, onSaved, onDeleteWallet } = props;
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    setServerError(null);
    setSubmitting(false);
  }, [request]);

  if (!request) return null;

  const isEditing = Boolean(request.editing);
  const copy = TITLES[request.mode];

  /** Grava no backend; mantém o modal aberto (com a mensagem) se der erro. */
  const persist = async (work: () => Promise<unknown>, message?: string) => {
    setSubmitting(true);
    setServerError(null);
    try {
      await work();
      onSaved(message ?? (isEditing ? copy.updated : copy.saved));
      onClose();
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'Não foi possível salvar.');
      setSubmitting(false);
    }
  };

  const formKey = `${request.mode}-${request.editing?.id ?? 'new'}`;
  const common = { month, defaultPerson, people };

  return (
    <Dialog
      open
      onClose={onClose}
      title={isEditing ? copy.edit : request.mode === 'wallet' ? 'Nova carteira VA / VR' : 'Novo lançamento'}
      description={isEditing ? undefined : `Competência: ${formatMonthLabel(month)}`}
      size="lg"
      footer={
        <>
          {request.mode === 'wallet' && request.editing ? (
            <Button variant="ghost" icon={Trash2} className="mr-auto text-rose-300 hover:text-rose-200" onClick={() => onDeleteWallet(request.editing!)}>
              Encerrar carteira
            </Button>
          ) : (
            <span className="mr-auto hidden text-xs text-slate-600 sm:block">Enter para salvar · Esc para fechar</span>
          )}
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" type="submit" form={FORM_ID} disabled={submitting}>
            {submitting ? 'Salvando…' : copy.submit}
          </Button>
        </>
      }
    >
      {!isEditing && request.mode !== 'wallet' && (
        <div className="-mx-1 mb-5 flex gap-1 overflow-x-auto px-1 pb-1" role="tablist">
          {MODES.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={request.mode === id}
              onClick={() => onRequestChange({ mode: id } as EntryRequest)}
              className={cn(
                'flex h-9 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-all',
                request.mode === id
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200',
              )}
            >
              <Icon size={14} />
              {label}
            </button>
          ))}
        </div>
      )}

      {serverError && (
        <div className="mb-4 flex gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-3 text-sm text-rose-200" role="alert">
          <TriangleAlert size={16} className="mt-0.5 shrink-0 text-rose-400" />
          {serverError}
        </div>
      )}

      {request.mode === 'income' && (
        <IncomeForm key={formKey} {...common} initial={request.editing} onSubmit={(input) => persist(() => actions.saveIncome(input, request.editing?.id))} />
      )}
      {request.mode === 'expense' && (
        <ExpenseForm
          key={formKey}
          {...common}
          cards={cards}
          wallets={wallets}
          initial={request.editing}
          onSubmitTransaction={(input) => persist(() => actions.saveTransaction(input, request.editing?.id))}
          onSubmitCard={(input) => persist(() => actions.saveCardExpense(input), 'Compra lançada no cartão')}
          onSubmitBenefit={(input) => persist(() => actions.saveBenefitTransaction(input), 'Gasto registrado no benefício')}
          onRequest={onRequestChange}
        />
      )}
      {request.mode === 'fixed' && (
        <FixedForm key={formKey} {...common} initial={request.editing} onSubmit={(input) => persist(() => actions.saveFixedExpense(input, request.editing?.id))} />
      )}
      {request.mode === 'card-expense' && (
        <CardExpenseForm
          key={formKey}
          {...common}
          cards={cards}
          initial={request.editing}
          presetCardId={request.cardId}
          onSubmit={(input) => persist(() => actions.saveCardExpense(input, request.editing?.id))}
          onRequestNewCard={() => onRequestChange({ mode: 'new-card' })}
        />
      )}
      {request.mode === 'new-card' && (
        <CardForm key={formKey} {...common} initial={request.editing} onSubmit={(input) => persist(() => actions.saveCard(input, request.editing?.id))} />
      )}
      {request.mode === 'wallet' && (
        <WalletForm key={formKey} {...common} initial={request.editing} presetKind={request.kind} onSubmit={(input) => persist(() => actions.saveWallet(input, request.editing?.id))} />
      )}
      {request.mode === 'benefit' && (
        <BenefitForm
          key={formKey}
          {...common}
          wallets={wallets}
          initial={request.editing}
          presetWalletId={request.walletId}
          presetKind={request.kind}
          onSubmit={(input) => persist(() => actions.saveBenefitTransaction(input, request.editing?.id))}
          onRequestWallet={() => onRequestChange({ mode: 'wallet' })}
        />
      )}
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Utilitários de formulário                                            */
/* ------------------------------------------------------------------ */

type Errors = Partial<Record<string, string>>;
type Common = { month: MonthKey; defaultPerson: Person; people: People };

function requireAmount(raw: string, errors: Errors, key = 'amount'): number {
  const value = parseMoneyInput(raw);
  if (!Number.isFinite(value) || value <= 0) errors[key] = 'Informe um valor maior que zero';
  return roundMoney(value);
}
function requireText(value: string, errors: Errors, key: string) {
  if (!value.trim()) errors[key] = 'Obrigatório';
  return value.trim();
}
function requireDay(raw: string, errors: Errors, key: string): number {
  const day = Number(raw);
  if (!Number.isInteger(day) || day < 1 || day > 31) errors[key] = 'Entre 1 e 31';
  return day;
}
function requireDate(raw: string, errors: Errors, key = 'date'): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) errors[key] = 'Data inválida';
  return raw;
}
const moneyText = (value?: number) => (value === undefined ? '' : value.toFixed(2).replace('.', ','));

function Form({ onSubmit, children, className }: { onSubmit: (e: FormEvent) => void; children: ReactNode; className?: string }) {
  return (
    <form id={FORM_ID} onSubmit={onSubmit} className={cn('space-y-4', className)} noValidate>
      {children}
    </form>
  );
}

function PersonPicker({
  label,
  value,
  onChange,
  people,
  allowJoint,
}: {
  label: string;
  value: Owner;
  onChange: (v: Owner) => void;
  people: People;
  allowJoint?: boolean;
}) {
  const options: Array<{ value: Owner; label: string }> = [
    { value: 'USER', label: people.name('USER') },
    { value: 'SPOUSE', label: people.name('SPOUSE') },
    ...(allowJoint ? [{ value: 'JOINT' as const, label: 'Conjunta' }] : []),
  ];
  return (
    <div className="space-y-1.5">
      <span className="text-xs font-medium text-slate-400">{label}</span>
      <Segmented value={value} onChange={onChange} options={options} />
    </div>
  );
}

function SharedToggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Toggle
      checked={value}
      onChange={onChange}
      label="Despesa do casal (entra no acerto)"
      description={value ? 'Conta para os dois e entra no cálculo do Pix do fim do mês.' : 'Pessoal: só de quem pagou, fora do acerto.'}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Receita (CLT, PJ / NF, outras)                                       */
/* ------------------------------------------------------------------ */

const INCOME_KINDS: Array<{ value: IncomeKind; label: string; icon: typeof Plus }> = [
  { value: 'CLT', label: 'CLT', icon: Landmark },
  { value: 'PJ_NF', label: 'PJ / NF', icon: FileText },
  { value: 'OTHER', label: 'Outra entrada', icon: Plus },
];
const KIND_CATEGORY: Record<IncomeKind, CategoryId> = { CLT: 'salary', PJ_NF: 'freelance', OTHER: 'other' };

function IncomeForm({ month, defaultPerson, people, initial, onSubmit }: Common & { initial?: IncomeRecord; onSubmit: (input: IncomeInput) => void }) {
  const [kind, setKind] = useState<IncomeKind>(initial?.kind ?? 'CLT');
  const [owner, setOwner] = useState<Owner>(initial?.owner ?? defaultPerson);
  const [description, setDescription] = useState(initial?.description ?? '');
  const [amount, setAmount] = useState(moneyText(initial?.amount));
  const [date, setDate] = useState(initial?.date ?? defaultDate(month));
  const [category, setCategory] = useState<CategoryId>(initial?.category ?? 'salary');
  const [isRecurring, setRecurring] = useState(initial?.isRecurring ?? true);
  const [nfNumber, setNfNumber] = useState(initial?.nfNumber ?? '');
  const [issueDate, setIssueDate] = useState(initial?.issueDate ?? '');
  const [errors, setErrors] = useState<Errors>({});

  const changeKind = (next: IncomeKind) => {
    setKind(next);
    setCategory(KIND_CATEGORY[next]);
    if (!initial) setRecurring(next === 'CLT');
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs: Errors = {};
    const value = requireAmount(amount, errs);
    const desc = requireText(description, errs, 'description');
    requireDate(date, errs);
    if (kind === 'PJ_NF' && issueDate) requireDate(issueDate, errs, 'issueDate');
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    onSubmit({
      description: desc,
      amount: value,
      kind,
      owner,
      category,
      date,
      isRecurring,
      nfNumber: kind === 'PJ_NF' ? nfNumber.trim() || null : null,
      issueDate: kind === 'PJ_NF' ? issueDate || null : null,
    });
  };

  return (
    <Form onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-slate-400">Tipo de receita</span>
          <Segmented value={kind} onChange={changeKind} options={INCOME_KINDS} />
        </div>
        <PersonPicker label="Titular" value={owner} onChange={setOwner} people={people} allowJoint />
      </div>
      <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
        <Field label="Valor" error={errors.amount}>
          <MoneyInput value={amount} onChange={setAmount} invalid={!!errors.amount} autoFocus />
        </Field>
        <Field label={kind === 'PJ_NF' ? 'Data de recebimento' : 'Data'} error={errors.date}>
          <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} invalid={!!errors.date} />
        </Field>
      </div>
      {kind === 'PJ_NF' && (
        <div className="grid gap-4 rounded-xl border border-slate-800 bg-slate-900/30 p-3.5 sm:grid-cols-2">
          <Field label="Número da NF" hint="opcional">
            <TextInput placeholder="Ex.: 1042" value={nfNumber} onChange={(e) => setNfNumber(e.target.value)} className="font-mono" />
          </Field>
          <Field label="Data de emissão" hint="opcional" error={errors.issueDate}>
            <TextInput type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} invalid={!!errors.issueDate} />
          </Field>
        </div>
      )}
      <Field label="Descrição" error={errors.description}>
        <TextInput
          placeholder={kind === 'CLT' ? 'Ex.: Salário — Empresa' : kind === 'PJ_NF' ? 'Ex.: Consultoria — Cliente' : 'Ex.: Reembolso, venda, rendimento…'}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          invalid={!!errors.description}
        />
      </Field>
      {kind === 'OTHER' && <CategoryPicker type="income" value={category} onChange={setCategory} exclude={['benefits']} />}
      <Toggle checked={isRecurring} onChange={setRecurring} label="Recorrente (todo mês)" description="Repete no mesmo dia a partir desta data. Você pode encerrar depois." />
      <p className="text-xs text-slate-500">VA e VR não entram aqui: cadastre-os como carteiras na aba VA / VR.</p>
    </Form>
  );
}

/* ------------------------------------------------------------------ */
/* Despesa do dia a dia                                                 */
/* ------------------------------------------------------------------ */

const METHODS: Array<{ value: PaymentMethod; label: string; icon: typeof QrCode }> = [
  { value: 'pix', label: 'Pix', icon: QrCode },
  { value: 'debit', label: 'Débito', icon: Landmark },
  { value: 'cash', label: 'Dinheiro', icon: Banknote },
  { value: 'credit', label: 'Crédito', icon: CreditCardIcon },
  { value: 'va', label: 'VA', icon: ShoppingCart },
  { value: 'vr', label: 'VR', icon: Utensils },
];

function ExpenseForm({
  month,
  defaultPerson,
  people,
  cards,
  wallets,
  initial,
  onSubmitTransaction,
  onSubmitCard,
  onSubmitBenefit,
  onRequest,
}: Common & {
  cards: CreditCard[];
  wallets: BenefitWallet[];
  initial?: Transaction;
  onSubmitTransaction: (input: TransactionInput) => void;
  onSubmitCard: (input: CardExpenseInput) => void;
  onSubmitBenefit: (input: BenefitTransactionInput) => void;
  onRequest: (request: EntryRequest) => void;
}) {
  const [description, setDescription] = useState(initial?.description ?? '');
  const [amount, setAmount] = useState(moneyText(initial?.amount));
  const [date, setDate] = useState(initial?.date ?? defaultDate(month));
  const [method, setMethod] = useState<PaymentMethod>(initial?.paymentMethod ?? 'pix');
  const [paidBy, setPaidBy] = useState<Person>(initial?.paidBy ?? defaultPerson);
  const [shared, setShared] = useState(initial?.shared ?? true);
  const [category, setCategory] = useState<CategoryId>(initial?.category ?? 'groceries');
  const [installments, setInstallments] = useState(1);
  const [errors, setErrors] = useState<Errors>({});

  const personCards = cards.filter((c) => c.owner === paidBy);
  const [cardId, setCardId] = useState('');
  const walletKind: BenefitKind | null = method === 'va' ? 'VA' : method === 'vr' ? 'VR' : null;
  const kindWallets = walletKind ? wallets.filter((w) => w.kind === walletKind) : [];
  const [walletId, setWalletId] = useState('');

  // Mantém cartão/carteira válidos ao trocar quem pagou ou o meio.
  useEffect(() => {
    if (!personCards.some((c) => c.id === cardId)) setCardId(personCards[0]?.id ?? cards[0]?.id ?? '');
  }, [paidBy, cards.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!kindWallets.some((w) => w.id === walletId)) {
      setWalletId((kindWallets.find((w) => w.owner === paidBy) ?? kindWallets[0])?.id ?? '');
    }
  }, [method, paidBy, wallets.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const methods = initial ? METHODS.filter((m) => m.value === 'pix' || m.value === 'debit' || m.value === 'cash') : METHODS;
  const changeMethod = (next: PaymentMethod) => {
    setMethod(next);
    if (next === 'va') setCategory('groceries');
    if (next === 'vr') setCategory('food');
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs: Errors = {};
    const value = requireAmount(amount, errs);
    const desc = requireText(description, errs, 'description');
    requireDate(date, errs);
    if (method === 'credit' && !cardId) errs.card = 'Cadastre um cartão primeiro';
    if (walletKind && !walletId) errs.wallet = `Cadastre uma carteira ${walletKind} primeiro`;
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    if (method === 'credit') {
      onSubmitCard({ cardId, description: desc, amountTotal: value, installmentsCount: installments, currentInstallment: 1, purchaseDate: date, category, shared, firstDueMonth: null });
    } else if (walletKind) {
      onSubmitBenefit({ walletId, kind: 'debit', amount: value, date, description: desc, category });
    } else {
      onSubmitTransaction({ description: desc, amount: value, type: 'expense', paymentMethod: method, date, category, paidBy, shared });
    }
  };

  return (
    <Form onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
        <Field label="Valor" error={errors.amount}>
          <MoneyInput value={amount} onChange={setAmount} invalid={!!errors.amount} autoFocus />
        </Field>
        <Field label="Data" error={errors.date}>
          <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} invalid={!!errors.date} />
        </Field>
      </div>
      <Field label="Descrição" error={errors.description}>
        <TextInput placeholder="Ex.: Mercado, almoço, Uber, farmácia…" value={description} onChange={(e) => setDescription(e.target.value)} invalid={!!errors.description} />
      </Field>
      <div className="space-y-1.5">
        <span className="text-xs font-medium text-slate-400">Meio de pagamento / carteira</span>
        <Segmented value={method} onChange={changeMethod} options={methods} columnsOnMobile={3} />
      </div>
      <PersonPicker label="Quem pagou" value={paidBy} onChange={(v) => setPaidBy(v as Person)} people={people} />

      {method === 'credit' &&
        (cards.length === 0 ? (
          <Notice action={<Button size="sm" icon={Plus} onClick={() => onRequest({ mode: 'new-card' })}>Novo cartão</Button>}>Nenhum cartão cadastrado.</Notice>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Cartão" error={errors.card}>
              <SelectInput value={cardId} onChange={setCardId}>
                {cards.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} •••• {c.last4Digits} ({people.name(c.owner)})
                  </option>
                ))}
              </SelectInput>
            </Field>
            <Field label="Parcelas" hint={installments > 1 ? `${installments}x de ${formatBRL(splitInstallments(parseMoneyInput(amount) || 0, installments).base)}` : 'à vista'}>
              <InstallmentsSelect value={installments} onChange={setInstallments} />
            </Field>
          </div>
        ))}

      {walletKind &&
        (kindWallets.length === 0 ? (
          <Notice action={<Button size="sm" icon={Plus} onClick={() => onRequest({ mode: 'wallet', kind: walletKind })}>Criar carteira {walletKind}</Button>}>
            Nenhuma carteira de {walletKind} cadastrada.
          </Notice>
        ) : (
          <Field label={`Carteira ${walletKind}`} error={errors.wallet} hint="sai do saldo do benefício, não da conta">
            <SelectInput value={walletId} onChange={setWalletId}>
              {kindWallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({people.name(w.owner)})
                </option>
              ))}
            </SelectInput>
          </Field>
        ))}

      {!walletKind && <SharedToggle value={shared} onChange={setShared} />}
      <CategoryPicker type="expense" value={category} onChange={setCategory} />
    </Form>
  );
}

function Notice({ children, action }: { children: ReactNode; action: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-indigo-500/25 bg-indigo-500/5 px-3.5 py-3 text-sm text-slate-300">
      {children}
      {action}
    </div>
  );
}

function InstallmentsSelect({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <SelectInput value={String(value)} onChange={(v) => onChange(Number(v))}>
      {Array.from({ length: 24 }, (_, i) => i + 1).map((n) => (
        <option key={n} value={n}>
          {n === 1 ? 'À vista (1x)' : `${n}x`}
        </option>
      ))}
    </SelectInput>
  );
}

/* ------------------------------------------------------------------ */
/* Conta fixa                                                           */
/* ------------------------------------------------------------------ */

function FixedForm({ month, defaultPerson, people, initial, onSubmit }: Common & { initial?: FixedExpenseRecord; onSubmit: (input: FixedExpenseInput) => void }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [amount, setAmount] = useState(moneyText(initial?.amount));
  const [dueDay, setDueDay] = useState(String(initial?.dueDay ?? 10));
  const [category, setCategory] = useState<CategoryId>(initial?.category ?? 'housing');
  const [autoRenew, setAutoRenew] = useState(initial?.autoRenew ?? true);
  const [paidBy, setPaidBy] = useState<Person>(initial?.paidBy ?? defaultPerson);
  const [shared, setShared] = useState(initial?.shared ?? true);
  const [alreadyPaid, setAlreadyPaid] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const startMonth = initial?.startMonth ?? month;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs: Errors = {};
    const value = requireAmount(amount, errs);
    const label = requireText(name, errs, 'name');
    const day = requireDay(dueDay, errs, 'dueDay');
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    onSubmit({ name: label, amount: value, dueDay: day, category, autoRenew, paidBy, shared, startMonth, paidThisMonth: alreadyPaid });
  };

  return (
    <Form onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
        <Field label="Valor mensal" error={errors.amount}>
          <MoneyInput value={amount} onChange={setAmount} invalid={!!errors.amount} autoFocus />
        </Field>
        <Field label="Dia do vencimento" error={errors.dueDay}>
          <TextInput type="number" min={1} max={31} value={dueDay} onChange={(e) => setDueDay(e.target.value)} invalid={!!errors.dueDay} className="font-mono" />
        </Field>
      </div>
      <Field label="Nome da conta" error={errors.name}>
        <TextInput placeholder="Ex.: Aluguel, energia, internet…" value={name} onChange={(e) => setName(e.target.value)} invalid={!!errors.name} />
      </Field>
      <PersonPicker label="Quem paga" value={paidBy} onChange={(v) => setPaidBy(v as Person)} people={people} />
      <SharedToggle value={shared} onChange={setShared} />
      <CategoryPicker type="expense" value={category} onChange={setCategory} />
      <div className={cn('grid gap-2', !initial && 'sm:grid-cols-2')}>
        <Toggle checked={autoRenew} onChange={setAutoRenew} label="Renovação automática" description={`Repete todo mês a partir de ${formatMonthLabel(startMonth).toLowerCase()}.`} />
        {!initial && <Toggle checked={alreadyPaid} onChange={setAlreadyPaid} label="Já paga neste mês" description="Marca como paga ao salvar." />}
      </div>
    </Form>
  );
}

/* ------------------------------------------------------------------ */
/* Compra parcelada no cartão                                           */
/* ------------------------------------------------------------------ */

function CardExpenseForm({
  month,
  people,
  cards,
  initial,
  presetCardId,
  onSubmit,
  onRequestNewCard,
}: Common & {
  cards: CreditCard[];
  initial?: CardExpenseRecord;
  presetCardId?: string;
  onSubmit: (input: CardExpenseInput) => void;
  onRequestNewCard: () => void;
}) {
  const [cardId, setCardId] = useState(initial?.cardId ?? presetCardId ?? cards[0]?.id ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [amount, setAmount] = useState(moneyText(initial?.amountTotal));
  const [installments, setInstallments] = useState(initial?.installmentsCount ?? 1);
  const [currentInstallment, setCurrentInstallment] = useState(initial?.currentInstallment ?? 1);
  const [date, setDate] = useState(initial?.purchaseDate ?? defaultDate(month));
  const [category, setCategory] = useState<CategoryId>(initial?.category ?? 'shopping');
  const [shared, setShared] = useState(initial?.shared ?? true);
  const [errors, setErrors] = useState<Errors>({});
  const [firstMonth, setFirstMonth] = useState<string>(initial?.firstDueMonth ?? '');
  const [firstTouched, setFirstTouched] = useState(Boolean(initial));

  useEffect(() => {
    if (currentInstallment > installments) setCurrentInstallment(installments);
  }, [installments, currentInstallment]);

  const card = cards.find((c) => c.id === cardId);
  // Mês da 1ª parcela: calculado pelo fechamento do cartão, mas pode ser ajustado.
  useEffect(() => {
    if (!firstTouched && card && /^\d{4}-\d{2}-\d{2}$/.test(date)) setFirstMonth(firstDueMonth(card, date));
  }, [card, date, firstTouched]);
  const total = parseMoneyInput(amount);
  const preview = useMemo(() => {
    if (!card || !Number.isFinite(total) || total <= 0) return null;
    const { base, first } = splitInstallments(total, installments);
    const remaining = roundMoney(base * (installments - currentInstallment + 1) + (currentInstallment === 1 ? first - base : 0));
    return { base, first, limitAfter: initial ? null : roundMoney(card.limitAvailable - remaining) };
  }, [card, total, installments, currentInstallment, initial]);
  const lastMonth = /^\d{4}-\d{2}$/.test(firstMonth) ? addMonths(firstMonth as MonthKey, installments - currentInstallment) : null;

  if (cards.length === 0) {
    return (
      <div className="space-y-4">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-slate-800 py-10 text-center">
          <CreditCardIcon className="text-slate-500" size={22} />
          <p className="text-sm text-slate-300">Cadastre um cartão para lançar compras parceladas.</p>
          <Button size="sm" icon={Plus} onClick={onRequestNewCard}>
            Novo cartão
          </Button>
        </div>
        <form id={FORM_ID} onSubmit={(e) => { e.preventDefault(); onRequestNewCard(); }} />
      </div>
    );
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs: Errors = {};
    const value = requireAmount(amount, errs);
    const desc = requireText(description, errs, 'description');
    requireDate(date, errs);
    if (!card) errs.card = 'Selecione um cartão';
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    onSubmit({
      cardId,
      description: desc,
      amountTotal: value,
      installmentsCount: installments,
      currentInstallment,
      purchaseDate: date,
      category,
      shared,
      firstDueMonth: /^\d{4}-\d{2}$/.test(firstMonth) ? (firstMonth as MonthKey) : null,
    });
  };

  return (
    <Form onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Cartão" error={errors.card}>
          <SelectInput value={cardId} onChange={setCardId}>
            {cards.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} •••• {c.last4Digits} ({people.name(c.owner)})
              </option>
            ))}
          </SelectInput>
        </Field>
        <Field label="Data da compra" error={errors.date}>
          <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} invalid={!!errors.date} />
        </Field>
      </div>
      <Field label="Descrição" error={errors.description}>
        <TextInput placeholder="Ex.: Geladeira, passagens…" value={description} onChange={(e) => setDescription(e.target.value)} invalid={!!errors.description} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
        <Field label="Valor total da compra" error={errors.amount}>
          <MoneyInput value={amount} onChange={setAmount} invalid={!!errors.amount} autoFocus />
        </Field>
        <Field label="Parcelas">
          <InstallmentsSelect value={installments} onChange={setInstallments} />
        </Field>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {[1, 2, 3, 6, 10, 12].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setInstallments(n)}
            aria-pressed={installments === n}
            className={cn(
              'h-7 rounded-lg border px-2.5 font-mono text-xs transition-colors',
              installments === n ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-200' : 'border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200',
            )}
          >
            {n}x
          </button>
        ))}
      </div>
      <Field label="1ª parcela na fatura de" hint={firstTouched ? 'ajustado manualmente' : 'calculado pelo fechamento do cartão'}>
        <TextInput
          type="month"
          value={firstMonth}
          onChange={(e) => {
            setFirstMonth(e.target.value);
            setFirstTouched(true);
          }}
        />
      </Field>

      {installments > 1 && (
        <Field label="Parcela atual" hint="Use > 1 para compras já em andamento">
          <SelectInput value={String(currentInstallment)} onChange={(v) => setCurrentInstallment(Number(v))}>
            {Array.from({ length: installments }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n === 1 ? 'Compra nova (1ª parcela na próxima fatura)' : `Próxima fatura cobra a ${n}ª parcela`}
              </option>
            ))}
          </SelectInput>
        </Field>
      )}
      <div className="grid gap-3 rounded-2xl border border-indigo-500/20 bg-gradient-to-br from-indigo-500/10 via-transparent to-transparent p-4 sm:grid-cols-3">
        <PreviewStat label="Parcela mensal" value={preview ? `${installments}x ${formatBRL(preview.base)}` : '—'} note={preview && preview.first !== preview.base ? `1ª de ${formatBRL(preview.first)}` : undefined} />
        <PreviewStat
          label="Parcelas geradas"
          value={/^\d{4}-\d{2}$/.test(firstMonth) ? formatMonthLabel(firstMonth as MonthKey) : '—'}
          note={lastMonth && installments > 1 ? `até ${formatMonthLabel(lastMonth).toLowerCase()} (${installments - currentInstallment + 1} faturas)` : card ? `fecha dia ${card.closingDay} · vence ${card.dueDay}` : undefined}
        />
        <PreviewStat
          label="Limite após a compra"
          value={preview?.limitAfter != null ? formatBRL(preview.limitAfter) : card ? formatBRL(card.limitAvailable) : '—'}
          tone={preview?.limitAfter != null && preview.limitAfter < 0 ? 'danger' : 'default'}
          note={preview?.limitAfter != null && preview.limitAfter < 0 ? 'Acima do limite disponível' : initial ? 'limite atual' : undefined}
        />
      </div>
      <SharedToggle value={shared} onChange={setShared} />
      <CategoryPicker type="expense" value={category} onChange={setCategory} />
    </Form>
  );
}

function PreviewStat({ label, value, note, tone = 'default' }: { label: string; value: string; note?: string; tone?: 'default' | 'danger' }) {
  return (
    <div>
      <p className="text-[11px] text-slate-500">{label}</p>
      <p className={cn('mt-1 font-mono text-sm font-semibold tabular-nums', tone === 'danger' ? 'text-rose-400' : 'text-slate-100')}>{value}</p>
      {note && <p className={cn('mt-0.5 text-[11px]', tone === 'danger' ? 'text-rose-400/80' : 'text-slate-500')}>{note}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Cartão                                                               */
/* ------------------------------------------------------------------ */

/** Presets literais para que o Tailwind gere as classes de gradiente. */
const GRADIENTS: Array<{ id: string; label: string; value: string }> = [
  { id: 'violet', label: 'Violeta', value: 'from-violet-600 via-purple-700 to-indigo-900' },
  { id: 'graphite', label: 'Grafite', value: 'from-zinc-700 via-neutral-900 to-black' },
  { id: 'orange', label: 'Laranja', value: 'from-orange-500 via-orange-600 to-amber-800' },
  { id: 'emerald', label: 'Esmeralda', value: 'from-emerald-500 via-teal-700 to-slate-900' },
  { id: 'ocean', label: 'Oceano', value: 'from-sky-500 via-blue-700 to-indigo-950' },
  { id: 'crimson', label: 'Carmim', value: 'from-rose-500 via-red-700 to-zinc-900' },
  { id: 'gold', label: 'Dourado', value: 'from-amber-300 via-yellow-600 to-stone-800' },
];

function CardForm({ defaultPerson, people, initial, onSubmit }: Common & { initial?: CreditCardRecord; onSubmit: (input: CreditCardInput) => void }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [last4, setLast4] = useState(initial?.last4Digits ?? '');
  const [brand, setBrand] = useState<CardBrand>(initial?.brand ?? 'mastercard');
  const [gradient, setGradient] = useState(initial?.colorGradient ?? GRADIENTS[0].value);
  const [limit, setLimit] = useState(moneyText(initial?.limitTotal));
  const [closingDay, setClosingDay] = useState(String(initial?.closingDay ?? ''));
  const [dueDay, setDueDay] = useState(String(initial?.dueDay ?? ''));
  const [owner, setOwner] = useState<Person>(initial?.owner ?? defaultPerson);
  const [errors, setErrors] = useState<Errors>({});

  const limitValue = parseMoneyInput(limit);
  const previewCard: CreditCard = {
    id: 'preview',
    name: name.trim() || 'Meu cartão',
    last4Digits: last4.padEnd(4, '•'),
    brand,
    colorGradient: gradient,
    limitTotal: Number.isFinite(limitValue) ? limitValue : 0,
    limitAvailable: Number.isFinite(limitValue) ? limitValue : 0,
    closingDay: Number(closingDay) || 1,
    dueDay: Number(dueDay) || 1,
    owner,
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs: Errors = {};
    const label = requireText(name, errs, 'name');
    if (!/^\d{4}$/.test(last4)) errs.last4 = '4 dígitos';
    const value = requireAmount(limit, errs, 'limit');
    const closing = requireDay(closingDay, errs, 'closingDay');
    const due = requireDay(dueDay, errs, 'dueDay');
    if (!errs.closingDay && !errs.dueDay && closing === due) errs.dueDay = 'Diferente do fechamento';
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    onSubmit({ name: label, last4Digits: last4, brand, colorGradient: gradient, limitTotal: value, closingDay: closing, dueDay: due, owner });
  };

  return (
    <form id={FORM_ID} onSubmit={submit} className="grid gap-5 sm:grid-cols-[248px_1fr]" noValidate>
      <div className="space-y-3">
        <div className="pointer-events-none">
          <CreditCardVisual card={previewCard} selected />
        </div>
        <div className="flex flex-wrap gap-2">
          {GRADIENTS.map((g) => (
            <button
              key={g.id}
              type="button"
              title={g.label}
              aria-label={`Cor ${g.label}`}
              aria-pressed={gradient === g.value}
              onClick={() => setGradient(g.value)}
              className={cn('size-7 rounded-full bg-gradient-to-br ring-offset-2 ring-offset-[#12151E] transition-transform hover:scale-110', g.value, gradient === g.value && 'ring-2 ring-white/70')}
            />
          ))}
        </div>
      </div>
      <div className="space-y-4">
        <PersonPicker label="Titular do cartão" value={owner} onChange={(v) => setOwner(v as Person)} people={people} />
        <Field label="Nome do cartão" error={errors.name}>
          <TextInput placeholder="Ex.: Nubank, Itaú…" value={name} onChange={(e) => setName(e.target.value)} invalid={!!errors.name} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Final" error={errors.last4}>
            <TextInput inputMode="numeric" maxLength={4} placeholder="1234" value={last4} onChange={(e) => setLast4(e.target.value.replace(/\D/g, '').slice(0, 4))} invalid={!!errors.last4} className="font-mono tracking-widest" />
          </Field>
          <Field label="Bandeira">
            <SelectInput value={brand} onChange={(v) => setBrand(v as CardBrand)}>
              <option value="mastercard">Mastercard</option>
              <option value="visa">Visa</option>
              <option value="elo">Elo</option>
              <option value="amex">American Express</option>
            </SelectInput>
          </Field>
        </div>
        <Field label="Limite total" error={errors.limit}>
          <MoneyInput value={limit} onChange={setLimit} invalid={!!errors.limit} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Dia do fechamento" error={errors.closingDay}>
            <TextInput type="number" min={1} max={31} placeholder="ex.: 3" value={closingDay} onChange={(e) => setClosingDay(e.target.value)} invalid={!!errors.closingDay} className="font-mono" />
          </Field>
          <Field label="Dia do vencimento" error={errors.dueDay}>
            <TextInput type="number" min={1} max={31} placeholder="ex.: 10" value={dueDay} onChange={(e) => setDueDay(e.target.value)} invalid={!!errors.dueDay} className="font-mono" />
          </Field>
        </div>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Carteira VA / VR                                                     */
/* ------------------------------------------------------------------ */

const BENEFIT_KINDS: Array<{ value: BenefitKind; label: string; icon: typeof Plus }> = [
  { value: 'VA', label: 'VA — alimentação', icon: ShoppingCart },
  { value: 'VR', label: 'VR — refeição', icon: Utensils },
];

function WalletForm({
  month,
  defaultPerson,
  people,
  initial,
  presetKind,
  onSubmit,
}: Common & { initial?: BenefitWallet; presetKind?: BenefitKind; onSubmit: (input: BenefitWalletInput) => void }) {
  const [owner, setOwner] = useState<Person>(initial?.owner ?? defaultPerson);
  const [kind, setKind] = useState<BenefitKind>(initial?.kind ?? presetKind ?? 'VA');
  const autoName = (k: BenefitKind, p: Person) => `${k} ${people.name(p)}`;
  const [name, setName] = useState(initial?.name ?? autoName(kind, owner));
  const [nameTouched, setNameTouched] = useState(Boolean(initial));
  const [monthlyCredit, setMonthlyCredit] = useState(moneyText(initial?.monthlyCredit));
  const [creditDay, setCreditDay] = useState(String(initial?.creditDay ?? 1));
  const [errors, setErrors] = useState<Errors>({});

  useEffect(() => {
    if (!nameTouched) setName(autoName(kind, owner));
  }, [kind, owner]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs: Errors = {};
    const label = requireText(name, errs, 'name');
    const credit = monthlyCredit.trim() ? parseMoneyInput(monthlyCredit) : 0;
    if (!Number.isFinite(credit) || credit < 0) errs.monthlyCredit = 'Valor inválido';
    const day = requireDay(creditDay, errs, 'creditDay');
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    onSubmit({ owner, kind, name: label, monthlyCredit: roundMoney(credit), creditDay: day, startMonth: initial?.startMonth ?? month });
  };

  return (
    <Form onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <PersonPicker label="De quem é" value={owner} onChange={(v) => setOwner(v as Person)} people={people} />
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-slate-400">Benefício</span>
          <Segmented value={kind} onChange={setKind} options={BENEFIT_KINDS} />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
        <Field label="Crédito mensal" hint="0 se varia todo mês" error={errors.monthlyCredit}>
          <MoneyInput value={monthlyCredit} onChange={setMonthlyCredit} invalid={!!errors.monthlyCredit} autoFocus />
        </Field>
        <Field label="Dia do crédito" error={errors.creditDay}>
          <TextInput type="number" min={1} max={31} value={creditDay} onChange={(e) => setCreditDay(e.target.value)} invalid={!!errors.creditDay} className="font-mono" />
        </Field>
      </div>
      <Field label="Nome" error={errors.name}>
        <TextInput value={name} onChange={(e) => { setName(e.target.value); setNameTouched(true); }} invalid={!!errors.name} />
      </Field>
      <p className="text-xs text-slate-500">
        O crédito mensal entra sozinho no saldo a partir de {formatMonthLabel(initial?.startMonth ?? month).toLowerCase()}. Créditos
        avulsos e gastos você lança em “VA / VR”. O saldo do benefício não se mistura com a conta.
      </p>
    </Form>
  );
}

/* ------------------------------------------------------------------ */
/* Lançamento em VA / VR                                                */
/* ------------------------------------------------------------------ */

function BenefitForm({
  month,
  people,
  wallets,
  initial,
  presetWalletId,
  presetKind,
  onSubmit,
  onRequestWallet,
}: Common & {
  wallets: BenefitWallet[];
  initial?: BenefitTransaction;
  presetWalletId?: string;
  presetKind?: 'credit' | 'debit';
  onSubmit: (input: BenefitTransactionInput) => void;
  onRequestWallet: () => void;
}) {
  const [walletId, setWalletId] = useState(initial?.walletId ?? presetWalletId ?? wallets[0]?.id ?? '');
  const [kind, setKind] = useState<'credit' | 'debit'>(initial?.kind ?? presetKind ?? 'debit');
  const wallet = wallets.find((w) => w.id === walletId);
  const [description, setDescription] = useState(initial?.description ?? '');
  const [amount, setAmount] = useState(moneyText(initial?.amount));
  const [date, setDate] = useState(initial?.date ?? defaultDate(month));
  const [category, setCategory] = useState<CategoryId>(initial?.category ?? (wallet?.kind === 'VR' ? 'food' : 'groceries'));
  const [errors, setErrors] = useState<Errors>({});

  if (wallets.length === 0) {
    return (
      <div className="space-y-4">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-slate-800 py-10 text-center">
          <Ticket className="text-slate-500" size={22} />
          <p className="text-sm text-slate-300">Cadastre primeiro o VA e o VR de cada um.</p>
          <Button size="sm" icon={Plus} onClick={onRequestWallet}>
            Nova carteira VA / VR
          </Button>
        </div>
        <form id={FORM_ID} onSubmit={(e) => { e.preventDefault(); onRequestWallet(); }} />
      </div>
    );
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs: Errors = {};
    const value = requireAmount(amount, errs);
    const desc = requireText(description, errs, 'description');
    requireDate(date, errs);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    onSubmit({ walletId, kind, amount: value, date, description: desc, category: kind === 'credit' ? 'benefits' : category });
  };

  return (
    <Form onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Carteira">
          <SelectInput value={walletId} onChange={(v) => { setWalletId(v); const w = wallets.find((x) => x.id === v); if (w && kind === 'debit') setCategory(w.kind === 'VR' ? 'food' : 'groceries'); }}>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({people.name(w.owner)})
              </option>
            ))}
          </SelectInput>
        </Field>
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-slate-400">Movimento</span>
          <Segmented
            value={kind}
            onChange={setKind}
            options={[
              { value: 'debit', label: 'Gasto', icon: Minus },
              { value: 'credit', label: 'Crédito extra', icon: Plus },
            ]}
          />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
        <Field label="Valor" error={errors.amount}>
          <MoneyInput value={amount} onChange={setAmount} invalid={!!errors.amount} autoFocus />
        </Field>
        <Field label="Data" error={errors.date}>
          <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} invalid={!!errors.date} />
        </Field>
      </div>
      <Field label="Descrição" error={errors.description}>
        <TextInput
          placeholder={kind === 'debit' ? 'Ex.: Mercado, almoço, padaria…' : 'Ex.: Crédito proporcional, ajuste…'}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          invalid={!!errors.description}
        />
      </Field>
      {kind === 'debit' && <CategoryPicker type="expense" value={category} onChange={setCategory} />}
    </Form>
  );
}
