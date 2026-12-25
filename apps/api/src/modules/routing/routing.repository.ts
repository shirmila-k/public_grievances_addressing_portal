import type { PrismaClient } from '@prisma/client';
import type { Priority } from '../../contracts/enums.js';
import type { RoutingRuleRecord } from './routing.types.js';

export interface RoutingRepository {
  listRules(): Promise<RoutingRuleRecord[]>;
  findRuleById(id: string): Promise<RoutingRuleRecord | null>;
  findActiveRulesForCategory(
    categoryId: string,
    jurisdictionCode?: string,
  ): Promise<RoutingRuleRecord[]>;
  createRule(data: {
    categoryId: string;
    departmentId: string;
    jurisdictionCode: string | null;
    priorityOverride: Priority | null;
    sortOrder: number;
    isActive: boolean;
  }): Promise<RoutingRuleRecord>;
  updateRule(
    id: string,
    data: Partial<{
      departmentId: string;
      jurisdictionCode: string | null;
      priorityOverride: Priority | null;
      sortOrder: number;
      isActive: boolean;
    }>,
  ): Promise<RoutingRuleRecord>;
  categoryExists(categoryId: string): Promise<boolean>;
  isDepartmentActive(departmentId: string): Promise<boolean>;
}

export class PrismaRoutingRepository implements RoutingRepository {
  private readonly db: PrismaClient;

  constructor(db: PrismaClient) {
    this.db = db;
  }

  async categoryExists(categoryId: string): Promise<boolean> {
    const row = await this.db.category.findUnique({
      where: { id: categoryId },
      select: { id: true },
    });
    return Boolean(row);
  }

  async isDepartmentActive(departmentId: string): Promise<boolean> {
    const row = await this.db.department.findUnique({
      where: { id: departmentId },
      select: { isActive: true },
    });
    return Boolean(row?.isActive);
  }

  async listRules(): Promise<RoutingRuleRecord[]> {
    const rows = await this.db.routingRule.findMany({
      include: {
        category: { select: { code: true, name: true } },
        department: { select: { name: true } },
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map((r) => ({
      id: r.id,
      categoryId: r.categoryId,
      departmentId: r.departmentId,
      jurisdictionCode: r.jurisdictionCode,
      priorityOverride: r.priorityOverride,
      sortOrder: r.sortOrder,
      isActive: r.isActive,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      categoryCode: r.category.code,
      categoryName: r.category.name,
      departmentName: r.department.name,
    }));
  }

  async findRuleById(id: string): Promise<RoutingRuleRecord | null> {
    const r = await this.db.routingRule.findUnique({
      where: { id },
      include: {
        category: { select: { code: true, name: true } },
        department: { select: { name: true } },
      },
    });
    if (!r) return null;
    return {
      id: r.id,
      categoryId: r.categoryId,
      departmentId: r.departmentId,
      jurisdictionCode: r.jurisdictionCode,
      priorityOverride: r.priorityOverride,
      sortOrder: r.sortOrder,
      isActive: r.isActive,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      categoryCode: r.category.code,
      categoryName: r.category.name,
      departmentName: r.department.name,
    };
  }

  async findActiveRulesForCategory(
    categoryId: string,
    jurisdictionCode?: string,
  ): Promise<RoutingRuleRecord[]> {
    const rows = await this.db.routingRule.findMany({
      where: {
        categoryId,
        isActive: true,
        department: { isActive: true },
        ...(jurisdictionCode
          ? { OR: [{ jurisdictionCode }, { jurisdictionCode: null }] }
          : { jurisdictionCode: null }),
      },
      include: {
        category: { select: { code: true, name: true } },
        department: { select: { name: true } },
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map((r) => ({
      id: r.id,
      categoryId: r.categoryId,
      departmentId: r.departmentId,
      jurisdictionCode: r.jurisdictionCode,
      priorityOverride: r.priorityOverride,
      sortOrder: r.sortOrder,
      isActive: r.isActive,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      categoryCode: r.category.code,
      categoryName: r.category.name,
      departmentName: r.department.name,
    }));
  }

  async createRule(data: {
    categoryId: string;
    departmentId: string;
    jurisdictionCode: string | null;
    priorityOverride: Priority | null;
    sortOrder: number;
    isActive: boolean;
  }): Promise<RoutingRuleRecord> {
    const r = await this.db.routingRule.create({
      data,
      include: {
        category: { select: { code: true, name: true } },
        department: { select: { name: true } },
      },
    });
    return {
      id: r.id,
      categoryId: r.categoryId,
      departmentId: r.departmentId,
      jurisdictionCode: r.jurisdictionCode,
      priorityOverride: r.priorityOverride,
      sortOrder: r.sortOrder,
      isActive: r.isActive,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      categoryCode: r.category.code,
      categoryName: r.category.name,
      departmentName: r.department.name,
    };
  }

  async updateRule(
    id: string,
    data: Partial<{
      departmentId: string;
      jurisdictionCode: string | null;
      priorityOverride: Priority | null;
      sortOrder: number;
      isActive: boolean;
    }>,
  ): Promise<RoutingRuleRecord> {
    const r = await this.db.routingRule.update({
      where: { id },
      data,
      include: {
        category: { select: { code: true, name: true } },
        department: { select: { name: true } },
      },
    });
    return {
      id: r.id,
      categoryId: r.categoryId,
      departmentId: r.departmentId,
      jurisdictionCode: r.jurisdictionCode,
      priorityOverride: r.priorityOverride,
      sortOrder: r.sortOrder,
      isActive: r.isActive,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      categoryCode: r.category.code,
      categoryName: r.category.name,
      departmentName: r.department.name,
    };
  }
}
