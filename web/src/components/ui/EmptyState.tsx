import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/cn';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
}

export function EmptyState({ icon: Icon, title, description, action, className, compact }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-slate-900/20 text-center',
        compact ? 'gap-2 px-4 py-6' : 'gap-3 px-6 py-10',
        className,
      )}
    >
      <span className="relative grid size-11 place-items-center rounded-2xl border border-slate-700/70 bg-gradient-to-b from-slate-800/80 to-slate-900 text-slate-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        <Icon size={20} strokeWidth={1.6} />
      </span>
      <div className="space-y-1">
        <p className="text-sm font-medium text-slate-200">{title}</p>
        {description && <p className="mx-auto max-w-xs text-xs leading-relaxed text-slate-500">{description}</p>}
      </div>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}
