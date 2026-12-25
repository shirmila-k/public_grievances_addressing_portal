import type { Priority } from '../../contracts/enums.js';

export interface RoutingRuleRecord {
  id: string;
  categoryId: string;
  departmentId: string;
  jurisdictionCode: string | null;
  priorityOverride: Priority | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  categoryCode?: string;
  categoryName?: string;
  departmentName?: string;
}

export interface RoutingRuleDTO {
  id: string;
  categoryId: string;
  categoryCode: string | null;
  categoryName: string | null;
  departmentId: string;
  departmentName: string | null;
  jurisdictionCode: string | null;
  priorityOverride: Priority | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export function toRoutingRuleDTO(r: RoutingRuleRecord): RoutingRuleDTO {
  return {
    id: r.id,
    categoryId: r.categoryId,
    categoryCode: r.categoryCode ?? null,
    categoryName: r.categoryName ?? null,
    departmentId: r.departmentId,
    departmentName: r.departmentName ?? null,
    jurisdictionCode: r.jurisdictionCode,
    priorityOverride: r.priorityOverride,
    sortOrder: r.sortOrder,
    isActive: r.isActive,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}
