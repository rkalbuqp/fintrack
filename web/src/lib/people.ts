import type { CoupleSettings, Owner, Scope } from '@shared/types';

export interface People {
  name: (owner: Owner) => string;
  scopeLabel: (scope: Scope) => string;
  initials: (owner: Owner) => string;
}

export function people(settings: CoupleSettings): People {
  const name = (owner: Owner) => (owner === 'USER' ? settings.userName : owner === 'SPOUSE' ? settings.spouseName : 'Casal');
  return {
    name,
    scopeLabel: (scope) => (scope === 'COUPLE' ? 'Casal' : name(scope)),
    initials: (owner) =>
      owner === 'JOINT'
        ? '∞'
        : name(owner)
            .split(/\s+/)
            .map((p) => p[0])
            .join('')
            .slice(0, 2)
            .toUpperCase(),
  };
}

/** Cores fixas por pessoa (usadas em avatares e etiquetas). */
export const PERSON_TONE: Record<Owner, string> = {
  USER: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  SPOUSE: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  JOINT: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
};
