import { FileText, HeartHandshake, Settings, User } from 'lucide-react';
import { cn } from '../../lib/cn';
import type { People } from '../../lib/people';
import type { Scope } from '@shared/types';

export type AppView = { page: 'dashboard'; scope: Scope } | { page: 'payroll' } | { page: 'settings' };

interface ViewTabsProps {
  view: AppView;
  people: People;
  onChange: (view: AppView) => void;
}

/** Navegação entre visão individual, visão do casal e configurações. */
export function ViewTabs({ view, people, onChange }: ViewTabsProps) {
  const tabs: Array<{ key: string; label: string; icon: typeof User; target: AppView; hint: string }> = [
    { key: 'COUPLE', label: 'Casal', icon: HeartHandshake, target: { page: 'dashboard', scope: 'COUPLE' }, hint: 'Visão conjunta + acerto via Pix' },
    { key: 'USER', label: people.name('USER'), icon: User, target: { page: 'dashboard', scope: 'USER' }, hint: 'Visão individual' },
    { key: 'SPOUSE', label: people.name('SPOUSE'), icon: User, target: { page: 'dashboard', scope: 'SPOUSE' }, hint: 'Visão individual' },
    { key: 'payroll', label: 'Folha', icon: FileText, target: { page: 'payroll' }, hint: 'Holerites com proventos e descontos' },
    { key: 'settings', label: 'Configurações', icon: Settings, target: { page: 'settings' }, hint: 'Casal, API e banco de dados' },
  ];
  const activeKey = view.page === 'dashboard' ? view.scope : view.page;

  return (
    <nav className="flex gap-1 overflow-x-auto rounded-xl border border-slate-800/80 bg-slate-900/50 p-1" aria-label="Visões">
      {tabs.map(({ key, label, icon: Icon, target, hint }) => (
        <button
          key={key}
          type="button"
          title={hint}
          aria-current={activeKey === key ? 'page' : undefined}
          onClick={() => onChange(target)}
          className={cn(
            'flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors',
            activeKey === key ? 'bg-slate-700/70 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200',
            key === 'settings' && 'ml-auto',
          )}
        >
          <Icon size={14} />
          <span className="max-w-[120px] truncate">{label}</span>
        </button>
      ))}
    </nav>
  );
}
