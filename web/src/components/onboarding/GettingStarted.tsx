import { ArrowRight, Briefcase, CalendarClock, Check, CreditCard, HeartHandshake, ShoppingCart, Sparkles, Ticket, X, type LucideIcon } from 'lucide-react';
import { cn } from '../../lib/cn';
import { IconButton } from '../ui/primitives';

export type OnboardingStep = 'names' | 'income' | 'benefits' | 'fixed' | 'card' | 'expense';

interface Step {
  id: OnboardingStep;
  title: string;
  description: string;
  icon: LucideIcon;
}

const STEPS: Step[] = [
  { id: 'names', title: 'Nomes do casal', description: 'Como chamar cada um e a divisão do Saldo Livre (50/50 por padrão).', icon: HeartHandshake },
  { id: 'income', title: 'Folha e receitas', description: 'Cole o holerite (CLT) e cadastre NFs PJ e outras entradas.', icon: Briefcase },
  { id: 'benefits', title: 'VA e VR', description: 'Uma carteira por benefício, com o crédito de todo mês.', icon: Ticket },
  { id: 'fixed', title: 'Contas fixas', description: 'Quem paga, se é do casal e o dia do vencimento.', icon: CalendarClock },
  { id: 'card', title: 'Cartões', description: 'Titular, limite, fechamento e vencimento.', icon: CreditCard },
  { id: 'expense', title: 'Gastos do dia a dia', description: 'Pix, débito, dinheiro, crédito, VA ou VR.', icon: ShoppingCart },
];

/** Guia inicial: some quando todos os passos são concluídos ou quando a pessoa fecha. */
export function GettingStarted({
  done,
  onStep,
  onDismiss,
}: {
  done: Record<OnboardingStep, boolean>;
  onStep: (step: OnboardingStep) => void;
  onDismiss: () => void;
}) {
  const completed = STEPS.filter((s) => done[s.id]).length;
  return (
    <section className="glass-panel relative overflow-hidden rounded-2xl p-5 sm:p-6">
      <div className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full bg-emerald-500/10 blur-3xl" />
      <IconButton icon={X} label="Fechar guia" onClick={onDismiss} className="absolute right-3 top-3" />
      <div className="relative flex items-start gap-3 pr-8">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300">
          <Sparkles size={17} />
        </span>
        <div>
          <h2 className="text-base font-semibold text-slate-50">
            Vamos montar suas finanças <span className="ml-1 font-mono text-xs font-normal text-slate-500">{completed}/{STEPS.length}</span>
          </h2>
          <p className="mt-0.5 text-sm text-slate-400">
            Tudo começa zerado. Cada passo abre o formulário certo — pule o que não usa e feche o guia quando quiser.
          </p>
        </div>
      </div>
      <ol className="relative mt-5 grid gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {STEPS.map((step, index) => {
          const Icon = step.icon;
          const isDone = done[step.id];
          return (
            <li key={step.id}>
              <button
                type="button"
                onClick={() => onStep(step.id)}
                className={cn(
                  'group flex h-full w-full flex-col gap-2 rounded-xl border p-3.5 text-left transition-all hover:-translate-y-0.5 hover:border-emerald-500/40 hover:bg-emerald-500/[0.04]',
                  isDone ? 'border-emerald-500/25 bg-emerald-500/[0.04]' : 'border-slate-800 bg-slate-900/40',
                )}
              >
                <span className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-slate-300">
                    <span className="font-mono text-xs text-slate-600">{index + 1}</span>
                    <Icon size={15} />
                  </span>
                  {isDone ? (
                    <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-400">
                      <Check size={13} strokeWidth={2.5} /> Feito
                    </span>
                  ) : (
                    <ArrowRight size={14} className="text-slate-600 transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-400" />
                  )}
                </span>
                <span className="text-sm font-medium text-slate-100">{step.title}</span>
                <span className="text-xs leading-relaxed text-slate-500">{step.description}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
