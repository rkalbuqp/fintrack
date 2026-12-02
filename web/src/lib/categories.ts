import {
  Briefcase,
  Car,
  FileText,
  ChartLine,
  CircleDashed,
  Gamepad2,
  GraduationCap,
  HeartPulse,
  House,
  ShoppingBag,
  ShoppingCart,
  Ticket,
  Tv,
  Utensils,
  type LucideIcon,
} from 'lucide-react';
import { CATEGORY_INFO, getCategoryInfo, type CategoryInfo } from '@shared/categories';
import type { CategoryId, TransactionType } from '@shared/types';

export interface CategoryMeta extends CategoryInfo {
  icon: LucideIcon;
}

const ICONS: Record<CategoryId, LucideIcon> = {
  groceries: ShoppingCart,
  food: Utensils,
  housing: House,
  transport: Car,
  health: HeartPulse,
  leisure: Gamepad2,
  education: GraduationCap,
  shopping: ShoppingBag,
  subscriptions: Tv,
  investments: ChartLine,
  salary: Briefcase,
  freelance: FileText,
  benefits: Ticket,
  other: CircleDashed,
};

const CATEGORY_LIST: CategoryMeta[] = Object.values(CATEGORY_INFO).map((info) => ({ ...info, icon: ICONS[info.id] }));

export function categoriesFor(type: TransactionType): CategoryMeta[] {
  return CATEGORY_LIST.filter((c) => c.scope.includes(type));
}

export function getCategory(id: CategoryId): CategoryMeta {
  const info = getCategoryInfo(id);
  return { ...info, icon: ICONS[info.id] };
}
