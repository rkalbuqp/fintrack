import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/cn';

interface PanelProps {
  title: string;
  subtitle?: ReactNode;
  icon?: LucideIcon;
  action?: ReactNode;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}

export function Panel({ title, subtitle, icon: Icon, action, className, bodyClassName, children }: PanelProps) {
  return (
    <section className={cn('glass-panel flex min-w-0 flex-col rounded-2xl', className)}>
      <header className="flex items-start justify-between gap-3 border-b border-slate-800/60 px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          {Icon && (
            <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-slate-700/60 bg-slate-800/40 text-slate-300">
              <Icon size={16} strokeWidth={1.75} />
            </span>
          )}
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold tracking-tight text-slate-100">{title}</h2>
            {subtitle && <p className="mt-0.5 truncate text-xs text-slate-500">{subtitle}</p>}
          </div>
        </div>
        {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
      </header>
      <div className={cn('flex-1 p-5', bodyClassName)}>{children}</div>
    </section>
  );
}
