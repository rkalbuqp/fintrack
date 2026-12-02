import type { CategoryId, TransactionType } from './types.ts';

export interface CategoryInfo {
  id: CategoryId;
  label: string;
  /** Cor fixa por categoria (paleta categórica validada para fundo escuro). */
  color: string;
  /** Em quais tipos de lançamento a categoria aparece no seletor. */
  scope: TransactionType[];
  /** No gráfico de rosca, categorias de cor neutra são agrupadas em "Outros". */
  groupInOther?: boolean;
}

const NEUTRAL = '#8B93A7';

export const CATEGORY_INFO: Record<CategoryId, CategoryInfo> = {
  groceries: { id: 'groceries', label: 'Mercado', color: '#E76624', scope: ['expense'] },
  food: { id: 'food', label: 'Refeições', color: '#D28E05', scope: ['expense'] },
  housing: { id: 'housing', label: 'Moradia', color: '#338CED', scope: ['expense'] },
  transport: { id: 'transport', label: 'Transporte', color: '#00A888', scope: ['expense'] },
  health: { id: 'health', label: 'Saúde', color: '#EB6263', scope: ['expense'] },
  leisure: { id: 'leisure', label: 'Lazer', color: '#E24D8B', scope: ['expense'] },
  education: { id: 'education', label: 'Educação', color: '#9887EF', scope: ['expense'] },
  shopping: { id: 'shopping', label: 'Compras', color: '#0AAC23', scope: ['expense'] },
  subscriptions: { id: 'subscriptions', label: 'Assinaturas', color: NEUTRAL, scope: ['expense'], groupInOther: true },
  investments: { id: 'investments', label: 'Investimentos', color: NEUTRAL, scope: ['income', 'expense'], groupInOther: true },
  salary: { id: 'salary', label: 'Salário (CLT)', color: '#10B981', scope: ['income'] },
  freelance: { id: 'freelance', label: 'PJ / NF', color: '#10B981', scope: ['income'] },
  benefits: { id: 'benefits', label: 'Benefícios', color: '#10B981', scope: ['income'] },
  other: { id: 'other', label: 'Outros', color: NEUTRAL, scope: ['income', 'expense'], groupInOther: true },
};

export const CATEGORY_IDS = Object.keys(CATEGORY_INFO) as CategoryId[];

export function getCategoryInfo(id: CategoryId): CategoryInfo {
  return CATEGORY_INFO[id] ?? CATEGORY_INFO.other;
}

export function isCategoryId(value: unknown): value is CategoryId {
  return typeof value === 'string' && value in CATEGORY_INFO;
}
