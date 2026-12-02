import { useCallback, useMemo, useState } from 'react';
import { CloudOff, LoaderCircle, Plus, RotateCw } from 'lucide-react';
import { useFinanceStore } from './hooks/useFinanceStore';
import { useHotkeys } from './hooks/useHotkeys';
import { useToday } from './hooks/useToday';
import { addMonths, currentMonthKey, dateInMonth, formatBRL, formatMonthLabel } from '@shared/format';
import {
  categoryBreakdown,
  dailyFlow,
  fixedExpensesForMonth,
  invoicesForMonth,
  resolveCards,
  scopeState,
  settlementForMonth,
  statementForMonth,
  summarizeMonth,
} from '@shared/finance';
import { DEFAULT_SETTINGS, type BenefitWallet, type FixedExpenseOccurrence, type MonthKey, type Payslip, type Person, type StatementEntry } from '@shared/types';
import { people as makePeople } from './lib/people';
import { TopBar } from './components/layout/TopBar';
import { ViewTabs, type AppView } from './components/layout/ViewTabs';
import { KpiGrid } from './components/kpi/KpiGrid';
import { DailyFlowChart } from './components/charts/DailyFlowChart';
import { CategoryDonut } from './components/charts/CategoryDonut';
import { FixedExpensesPanel } from './components/fixed/FixedExpensesPanel';
import { CreditCardsPanel } from './components/cards/CreditCardsPanel';
import { StatementPanel } from './components/transactions/StatementPanel';
import { BenefitsPanel } from './components/benefits/BenefitsPanel';
import { SettlementPanel } from './components/settlement/SettlementPanel';
import { SettingsPage } from './components/settings/SettingsPage';
import { PayrollPage } from './components/payroll/PayrollPage';
import { PayslipEditor, PastePayslipDialog, type PayslipDraft } from './components/payroll/PayslipEditor';
import { InstallmentsDialog } from './components/cards/InstallmentsDialog';
import { OliverCard } from './components/oliver/OliverCard';
import { oliverState } from '@shared/oliver';
import { installmentSeries } from '@shared/finance';
import { GettingStarted, type OnboardingStep } from './components/onboarding/GettingStarted';
import { EntryModal, type EntryRequest } from './components/modal/EntryModal';
import { ConfirmDialog } from './components/ui/Dialog';
import { Button } from './components/ui/primitives';
import { Toaster, useToasts } from './components/ui/Toaster';
import { TextInput } from './components/modal/fields';
import { getApiConnection, saveApiConnection, supportsConnectionSettings, type ApiConnection } from './api';

interface ConfirmState {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => Promise<unknown>;
}

const GUIDE_KEY = 'fintrack:guide-dismissed';
/** Preferências de interface apenas (os dados ficam no backend). */
const readFlag = (key: string) => {
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
};
const writeFlag = (key: string) => {
  try {
    window.localStorage.setItem(key, '1');
  } catch {
    /* ignore */
  }
};
const errorMessage = (error: unknown) => (error instanceof Error ? error.message : 'Algo deu errado');

export default function App() {
  const { state, status, loadError, reload, actions } = useFinanceStore();
  const today = useToday();
  const [month, setMonth] = useState<MonthKey>(currentMonthKey);
  const [view, setView] = useState<AppView>({ page: 'dashboard', scope: 'COUPLE' });
  const [entry, setEntry] = useState<EntryRequest | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [payslipDraft, setPayslipDraft] = useState<PayslipDraft | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [seriesId, setSeriesId] = useState<string | null>(null);
  const { toasts, notify } = useToasts();

  const scope = view.page === 'dashboard' ? view.scope : 'COUPLE';
  const people = useMemo(() => makePeople(state.settings), [state.settings]);
  const defaultPerson: Person = scope === 'COUPLE' ? 'USER' : scope;

  /* ---------------- dados derivados (visão + mês) ---------------- */
  const scoped = useMemo(() => scopeState(state, scope), [state, scope]);
  const summary = useMemo(() => summarizeMonth(scoped, month, today), [scoped, month, today]);
  const fixedItems = useMemo(() => fixedExpensesForMonth(scoped, month, today), [scoped, month, today]);
  const invoices = useMemo(() => invoicesForMonth(scoped, month, today), [scoped, month, today]);
  const statement = useMemo(() => statementForMonth(scoped, month, today), [scoped, month, today]);
  const flow = useMemo(() => dailyFlow(scoped, month, today), [scoped, month, today]);
  const breakdown = useMemo(() => categoryBreakdown(scoped, month, today), [scoped, month, today]);
  const settlement = useMemo(() => settlementForMonth(state, month, today), [state, month, today]);
  const allCards = useMemo(() => resolveCards(state, today), [state, today]);
  const oliver = useMemo(() => oliverState(state, today), [state, today]);
  const seriesExpense = seriesId ? state.cardExpenses.find((e) => e.id === seriesId) ?? null : null;
  const seriesCard = seriesExpense ? state.cards.find((c) => c.id === seriesExpense.cardId) ?? null : null;

  const onboarding = useMemo<Record<OnboardingStep, boolean>>(
    () => ({
      names: state.settings.userName !== DEFAULT_SETTINGS.userName || state.settings.spouseName !== DEFAULT_SETTINGS.spouseName,
      income: state.incomes.length + state.payslips.length > 0,
      benefits: state.benefitWallets.length > 0,
      fixed: state.fixedExpenses.length > 0,
      card: state.cards.length > 0,
      expense: state.transactions.length + state.cardExpenses.length + state.benefitTransactions.length > 0,
    }),
    [state],
  );
  const [guideDismissed, setGuideDismissed] = useState(() => readFlag(GUIDE_KEY));
  const showGuide = !guideDismissed && Object.values(onboarding).some((v) => !v);

  /* ---------------- helpers ---------------- */
  const openEntry = useCallback((request: EntryRequest = { mode: 'expense' }) => setEntry(request), []);
  const closeEntry = useCallback(() => setEntry(null), []);

  const run = useCallback(
    async (work: () => Promise<unknown>, success?: string) => {
      try {
        await work();
        if (success) notify(success);
      } catch (error) {
        notify(errorMessage(error), 'error');
      }
    },
    [notify],
  );

  const ask = (next: ConfirmState) => setConfirm(next);
  const runConfirm = async () => {
    const current = confirm;
    setConfirm(null);
    if (current) await current.onConfirm();
  };

  useHotkeys(
    [
      { key: 'n', handler: () => openEntry() },
      { key: 'k', mod: true, allowInInputs: true, handler: () => openEntry() },
      { key: 'arrowleft', handler: () => setMonth((m) => addMonths(m, -1)) },
      { key: 'arrowright', handler: () => setMonth((m) => addMonths(m, 1)) },
      { key: 't', handler: () => setMonth(currentMonthKey()) },
    ],
    status === 'ready' && !entry && !confirm && !payslipDraft && !pasteOpen && !seriesId,
  );

  /* ---------------- handlers ---------------- */
  const handleToggleFixed = (id: string) => {
    const item = fixedItems.find((f) => f.id === id);
    if (!item) return;
    const paid = item.status !== 'paid';
    void run(() => actions.setFixedExpensePaid(id, month, paid), paid ? `${item.name} marcada como paga` : `${item.name} voltou para pendente`);
  };

  const handleRemoveFixed = (item: FixedExpenseOccurrence) =>
    ask({
      title: 'Remover conta fixa',
      description: item.autoRenew
        ? `"${item.name}" deixará de aparecer a partir de ${formatMonthLabel(month)}. Os meses anteriores ficam no histórico.`
        : `"${item.name}" será excluída.`,
      confirmLabel: 'Remover',
      onConfirm: () => run(() => actions.removeFixedExpense(item.id, month), 'Conta fixa removida'),
    });

  const editFixed = (id: string) => {
    const record = state.fixedExpenses.find((f) => f.id === id);
    if (record) openEntry({ mode: 'fixed', editing: record });
  };
  const editCardExpense = (id: string) => {
    const record = state.cardExpenses.find((e) => e.id === id);
    if (record) openEntry({ mode: 'card-expense', editing: record });
  };
  const editWallet = (id: string) => {
    const record = state.benefitWallets.find((w) => w.id === id);
    if (record) openEntry({ mode: 'wallet', editing: record });
  };

  const handleRemoveCardExpense = (id: string, description: string) =>
    ask({
      title: 'Excluir compra no cartão',
      description: `"${description}" e todas as suas parcelas serão removidas das faturas, liberando o limite.`,
      confirmLabel: 'Excluir compra',
      onConfirm: () => run(() => actions.removeCardExpense(id), 'Compra excluída'),
    });

  const handleRemoveCard = (id: string, name: string) =>
    ask({
      title: 'Remover cartão',
      description: `O cartão "${name}" e todas as compras vinculadas a ele serão excluídos.`,
      confirmLabel: 'Remover cartão',
      onConfirm: () => run(() => actions.removeCard(id), 'Cartão removido'),
    });

  const handleDeleteWallet = (wallet: BenefitWallet) =>
    ask({
      title: 'Encerrar carteira',
      description: `"${wallet.name}" deixa de receber crédito a partir de ${formatMonthLabel(month)}. Se ainda não tiver histórico, é excluída.`,
      confirmLabel: 'Encerrar',
      onConfirm: async () => {
        setEntry(null);
        await run(() => actions.removeWallet(wallet.id, month), 'Carteira encerrada');
      },
    });

  const handleEditStatement = (item: StatementEntry) => {
    const { ref } = item;
    switch (ref.type) {
      case 'income': {
        const record = state.incomes.find((i) => i.id === ref.id);
        if (record) openEntry({ mode: 'income', editing: record });
        break;
      }
      case 'transaction': {
        const record = state.transactions.find((t) => t.id === ref.id);
        if (record?.type === 'expense') openEntry({ mode: 'expense', editing: record });
        else notify('Receitas avulsas antigas só podem ser excluídas', 'info');
        break;
      }
      case 'cardExpense':
        editCardExpense(ref.id);
        break;
      case 'fixed':
        editFixed(ref.id);
        break;
      case 'benefit': {
        const record = state.benefitTransactions.find((t) => t.id === ref.id);
        if (record) openEntry({ mode: 'benefit', editing: record });
        break;
      }
      case 'benefitAuto':
        editWallet(ref.walletId);
        break;
      case 'payslip': {
        const p = state.payslips.find((x) => x.id === ref.id);
        if (!p) break;
        if (ref.projected) duplicatePayslip(p, month);
        else setPayslipDraft({ id: p.id, input: p });
        break;
      }
    }
  };

  const handleRemoveStatement = (item: StatementEntry) => {
    const { ref } = item;
    switch (ref.type) {
      case 'transaction':
        void run(() => actions.removeTransaction(ref.id), 'Lançamento excluído');
        break;
      case 'benefit':
        void run(() => actions.removeBenefitTransaction(ref.id), 'Lançamento do benefício excluído');
        break;
      case 'fixed':
        void run(() => actions.setFixedExpensePaid(ref.id, month, false), `${item.description} voltou para pendente`);
        break;
      case 'income':
        ask({
          title: ref.recurring ? 'Encerrar receita recorrente' : 'Excluir receita',
          description: ref.recurring
            ? `"${item.description}" deixará de ser prevista a partir de ${formatMonthLabel(month)}. Meses anteriores continuam no histórico.`
            : `"${item.description}" será excluída.`,
          confirmLabel: ref.recurring ? 'Encerrar' : 'Excluir',
          onConfirm: () => run(() => actions.removeIncome(ref.id, month), 'Receita atualizada'),
        });
        break;
      case 'cardExpense':
        handleRemoveCardExpense(ref.id, item.description);
        break;
      case 'benefitAuto':
        editWallet(ref.walletId);
        break;
    }
  };

  const newPayslipDraft = (): PayslipDraft => ({
    input: {
      owner: defaultPerson,
      employer: state.payslips.at(-1)?.employer ?? '',
      role: state.payslips.at(-1)?.role ?? '',
      competence: month,
      paymentDate: dateInMonth(month, 30),
      baseSalary: 0,
      fgtsBase: 0,
      fgtsMonth: 0,
      irrfBase: 0,
      projectForward: true,
      notes: null,
      items: [],
    },
  });

  /** Copia um holerite para a competência seguinte (ou para `target`), mantendo todas as rubricas. */
  const duplicatePayslip = (p: Payslip, target?: MonthKey) => {
    const competence = target ?? addMonths(p.competence, 1);
    const offset = Number(competence.slice(0, 4)) * 12 + Number(competence.slice(5, 7)) - (Number(p.competence.slice(0, 4)) * 12 + Number(p.competence.slice(5, 7)));
    const payMonth = addMonths(p.paymentDate.slice(0, 7) as MonthKey, offset);
    const { id: _id, ...rest } = p;
    setPayslipDraft({ input: { ...rest, competence, paymentDate: dateInMonth(payMonth, Number(p.paymentDate.slice(8, 10))), notes: null } });
  };

  const removePayslip = (p: Payslip) =>
    ask({
      title: 'Excluir holerite',
      description: `O holerite de ${formatMonthLabel(p.competence)} (${p.employer}) e todas as rubricas serão excluídos.`,
      confirmLabel: 'Excluir',
      onConfirm: () => run(() => actions.removePayslip(p.id), 'Holerite excluído'),
    });

  const handleOnboarding = (step: OnboardingStep) => {
    if (step === 'names') return setView({ page: 'settings' });
    if (step === 'income' && state.payslips.length === 0) return setView({ page: 'payroll' });
    const map: Record<Exclude<OnboardingStep, 'names'>, EntryRequest> = {
      income: { mode: 'income' },
      benefits: { mode: 'wallet' },
      fixed: { mode: 'fixed' },
      card: { mode: 'new-card' },
      expense: { mode: 'expense' },
    };
    openEntry(map[step]);
  };

  const handleRecordSettlement = () => {
    const t = settlement.transfer;
    if (!t) return;
    void run(
      () => actions.recordSettlement({ month, fromPerson: t.from, toPerson: t.to, amount: t.amount, note: null }),
      `Pix de ${formatBRL(t.amount)} registrado`,
    );
  };

  const handleExport = () =>
    run(async () => {
      const backup = await actions.exportBackup();
      const json = JSON.stringify(backup, null, 2);
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `fintrack-backup-${today}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      await navigator.clipboard?.writeText(json).catch(() => undefined);
    }, 'Backup exportado (também copiado)');

  const handleImport = (file: File) =>
    ask({
      title: 'Importar backup',
      description: `Os dados atuais serão substituídos pelo conteúdo de "${file.name}".`,
      confirmLabel: 'Importar',
      onConfirm: () =>
        run(async () => {
          let parsed: unknown;
          try {
            parsed = JSON.parse(await file.text());
          } catch {
            throw new Error('O arquivo não é um JSON válido');
          }
          await actions.importBackup(parsed);
        }, 'Backup importado'),
    });

  /* ---------------- render ---------------- */
  if (status !== 'ready') return <LoadScreen status={status} error={loadError} onRetry={reload} />;

  const isCouple = scope === 'COUPLE';
  const subtitle =
    view.page === 'settings'
      ? 'Casal, datas, conexão com a API e backup'
      : view.page === 'payroll'
        ? 'Holerites com proventos e descontos discriminados'
      : `${isCouple ? 'Visão conjunta do casal' : `Visão individual de ${people.name(scope)}`} · ${
          month === currentMonthKey() ? 'mês corrente' : month < currentMonthKey() ? 'histórico' : 'projeção'
        }`;

  return (
    <div className="relative min-h-screen bg-[#090A0F] text-slate-200 antialiased">
      <BackgroundDecor />
      <TopBar month={month} onMonthChange={setMonth} onNewEntry={() => openEntry()} />

      <main className="relative mx-auto max-w-[1440px] space-y-4 px-4 pb-28 pt-6 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-50 sm:text-2xl">
              {view.page === 'settings' ? 'Configurações' : view.page === 'payroll' ? 'Folha de pagamento' : formatMonthLabel(month)}
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>
          </div>
          <ViewTabs view={view} people={people} onChange={setView} />
        </div>

        {view.page === 'payroll' ? (
          <PayrollPage
            payslips={state.payslips}
            scope="COUPLE"
            people={people}
            onNew={() => setPayslipDraft(newPayslipDraft())}
            onPaste={() => setPasteOpen(true)}
            onEdit={(p) => setPayslipDraft({ id: p.id, input: p })}
            onDuplicate={(p) => duplicatePayslip(p)}
            onRemove={removePayslip}
          />
        ) : view.page === 'settings' ? (
          <SettingsPage
            settings={state.settings}
            actions={actions}
            notify={notify}
            onExport={() => void handleExport()}
            onImport={handleImport}
            onReconnected={() => void reload()}
            onLoadSample={() =>
              ask({
                title: 'Carregar dados de exemplo',
                description: 'Todos os dados atuais serão substituídos por um casal fictício (Ana e Carla). Exporte um backup antes, se precisar.',
                confirmLabel: 'Carregar exemplo',
                onConfirm: () => run(() => actions.loadSample(), 'Dados de exemplo carregados'),
              })
            }
            onClear={() =>
              ask({
                title: 'Apagar todos os dados',
                description: 'Receitas, VA/VR, contas, cartões, lançamentos e acertos serão apagados do banco. Exporte um backup antes se quiser guardá-los.',
                confirmLabel: 'Apagar tudo',
                onConfirm: () => run(() => actions.clearAll(), 'Dados apagados'),
              })
            }
          />
        ) : (
          <>
            {showGuide && (
              <GettingStarted
                done={onboarding}
                onStep={handleOnboarding}
                onDismiss={() => {
                  setGuideDismissed(true);
                  writeFlag(GUIDE_KEY);
                }}
              />
            )}

            <OliverCard oliver={oliver} />

            <KpiGrid summary={summary} />

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {isCouple && (
                <SettlementPanel
                  settlement={settlement}
                  people={people}
                  onRecord={handleRecordSettlement}
                  onUndo={() => void run(() => actions.removeSettlement(month), 'Registro do Pix desfeito')}
                  onCopy={(amount) =>
                    void run(() => navigator.clipboard.writeText(amount.toFixed(2).replace('.', ',')), 'Valor copiado')
                  }
                />
              )}

              <DailyFlowChart data={flow} month={month} />
              <CategoryDonut data={breakdown} />

              <FixedExpensesPanel
                items={fixedItems}
                people={people}
                showPayer={isCouple}
                onToggle={handleToggleFixed}
                onRemove={handleRemoveFixed}
                onEdit={editFixed}
                onAdd={() => openEntry({ mode: 'fixed' })}
              />
              <CreditCardsPanel
                invoices={invoices}
                people={people}
                showOwner={isCouple}
                onAddExpense={(cardId) => openEntry({ mode: 'card-expense', cardId })}
                onAddCard={() => openEntry({ mode: 'new-card' })}
                onRemoveExpense={handleRemoveCardExpense}
                onRemoveCard={handleRemoveCard}
                onEditCard={(id) => {
                  const record = state.cards.find((c) => c.id === id);
                  if (record) openEntry({ mode: 'new-card', editing: record });
                }}
                onEditExpense={editCardExpense}
                onViewSeries={setSeriesId}
              />

              <BenefitsPanel
                benefits={summary.benefits}
                people={people}
                showOwner={isCouple}
                className="lg:col-span-4"
                onAddWallet={() => openEntry({ mode: 'wallet' })}
                onEditWallet={editWallet}
                onCredit={(walletId) => openEntry({ mode: 'benefit', walletId, kind: 'credit' })}
                onSpend={(walletId) => openEntry({ mode: 'benefit', walletId, kind: 'debit' })}
              />
              <StatementPanel
                entries={statement}
                people={people}
                showPerson={isCouple}
                className="lg:col-span-8"
                onRemove={handleRemoveStatement}
                onEdit={handleEditStatement}
                onNewEntry={() => openEntry()}
              />
            </div>
          </>
        )}

        <p className="pt-2 text-center text-xs text-slate-600">Dados salvos no banco de dados do servidor. Backups em Configurações.</p>
      </main>

      <button
        type="button"
        onClick={() => openEntry()}
        aria-label="Novo lançamento"
        className="fixed bottom-6 right-6 z-40 grid size-14 place-items-center rounded-2xl bg-emerald-500 text-emerald-950 shadow-[0_12px_40px_-8px_rgba(16,185,129,0.8)] transition-transform hover:scale-105 active:scale-95 sm:hidden"
      >
        <Plus size={24} strokeWidth={2.5} />
      </button>

      <EntryModal
        request={entry}
        month={month}
        defaultPerson={defaultPerson}
        people={people}
        cards={allCards}
        wallets={state.benefitWallets.filter((w) => !w.endMonth || w.endMonth >= month)}
        actions={actions}
        onRequestChange={setEntry}
        onClose={closeEntry}
        onSaved={(message) => notify(message)}
        onDeleteWallet={handleDeleteWallet}
      />

      <PayslipEditor
        draft={payslipDraft}
        people={people}
        onClose={() => setPayslipDraft(null)}
        onSave={async (input, id) => {
          await actions.savePayslip(input, id);
          notify(id ? 'Holerite atualizado' : `Holerite de ${formatMonthLabel(input.competence)} salvo`);
        }}
      />
      <PastePayslipDialog
        open={pasteOpen}
        onClose={() => setPasteOpen(false)}
        onParsed={(draft) => {
          setPasteOpen(false);
          setPayslipDraft({ ...draft, input: { ...draft.input, owner: defaultPerson } });
        }}
      />
      <InstallmentsDialog
        expense={seriesExpense}
        card={seriesCard}
        installments={seriesId ? installmentSeries(state, seriesId) : []}
        today={today}
        onClose={() => setSeriesId(null)}
        onUpdate={(id, amount) => run(() => actions.updateInstallment(id, amount), 'Parcela atualizada')}
        onDelete={(inst) =>
          ask({
            title: 'Excluir parcela',
            description: `A parcela ${inst.number} (${formatMonthLabel(inst.dueMonth)}) sai da fatura. As outras continuam.`,
            confirmLabel: 'Excluir parcela',
            onConfirm: () => run(() => actions.removeInstallment(inst.id, inst.expenseId), 'Parcela excluída'),
          })
        }
        onEditPurchase={() => {
          const id = seriesId;
          setSeriesId(null);
          if (id) editCardExpense(id);
        }}
        onDeleteSeries={() => {
          const exp = seriesExpense;
          setSeriesId(null);
          if (exp) handleRemoveCardExpense(exp.id, exp.description);
        }}
      />

      <ConfirmDialog
        open={confirm !== null}
        title={confirm?.title ?? ''}
        description={confirm?.description ?? ''}
        confirmLabel={confirm?.confirmLabel ?? 'Confirmar'}
        onConfirm={() => void runConfirm()}
        onCancel={() => setConfirm(null)}
      />

      <Toaster toasts={toasts} />
    </div>
  );
}

function LoadScreen({ status, error, onRetry }: { status: 'loading' | 'error' | 'ready'; error: string | null; onRetry: () => void }) {
  const [conn, setConn] = useState<ApiConnection>(getApiConnection);
  return (
    <div className="grid min-h-screen place-items-center bg-[#090A0F] p-6 text-center text-slate-300">
      {status === 'loading' ? (
        <div className="flex flex-col items-center gap-3 text-sm text-slate-500">
          <LoaderCircle className="animate-spin text-emerald-400" size={22} />
          Carregando seus dados…
        </div>
      ) : (
        <div className="flex max-w-sm flex-col items-center gap-3">
          <span className="grid size-12 place-items-center rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-300">
            <CloudOff size={22} />
          </span>
          <p className="text-base font-medium text-slate-100">Não foi possível carregar os dados</p>
          <p className="text-sm text-slate-500">{error}</p>
          <Button icon={RotateCw} onClick={onRetry}>
            Tentar novamente
          </Button>
          {supportsConnectionSettings && (
            <form
              className="mt-4 w-full space-y-2 rounded-2xl border border-slate-800 bg-slate-900/40 p-4 text-left"
              onSubmit={(e) => {
                e.preventDefault();
                saveApiConnection(conn);
                onRetry();
              }}
            >
              <p className="text-xs font-medium text-slate-400">Conexão com a API</p>
              <TextInput placeholder="Endereço (vazio = este site)" value={conn.url} onChange={(e) => setConn({ ...conn, url: e.target.value.trim() })} />
              <TextInput type="password" placeholder="Token (se o servidor exigir)" value={conn.token} onChange={(e) => setConn({ ...conn, token: e.target.value })} />
              <Button type="submit" size="sm" variant="primary">
                Salvar e conectar
              </Button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

function BackgroundDecor() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
      <div className="absolute -left-40 -top-40 size-[520px] rounded-full bg-emerald-500/[0.07] blur-[120px]" />
      <div className="absolute -right-40 top-1/3 size-[520px] rounded-full bg-indigo-500/[0.07] blur-[120px]" />
      <div className="absolute inset-0 bg-[linear-gradient(rgba(148,163,184,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.035)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
    </div>
  );
}
