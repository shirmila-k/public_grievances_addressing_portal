import crypto from 'node:crypto';
import type { Priority } from '../../contracts/enums.js';
import type { InMemoryDepartmentsRepository } from '../departments/in-memory-departments.repository.js';
import type { RoutingRepository } from './routing.repository.js';
import type { RoutingRuleRecord } from './routing.types.js';

export class InMemoryRoutingRepository implements RoutingRepository {
  public rules: RoutingRuleRecord[] = [];
  private readonly deptRepo: InMemoryDepartmentsRepository;

  constructor(deptRepo: InMemoryDepartmentsRepository) {
    this.deptRepo = deptRepo;
  }

  async categoryExists(categoryId: string): Promise<boolean> {
    return this.deptRepo.categories.some((c) => c.id === categoryId);
  }

  async isDepartmentActive(departmentId: string): Promise<boolean> {
    const d = this.deptRepo.departments.find((item) => item.id === departmentId);
    return Boolean(d?.isActive);
  }

  private hydrate(r: RoutingRuleRecord): RoutingRuleRecord {
    const cat = this.deptRepo.categories.find((c) => c.id === r.categoryId);
    const dept = this.deptRepo.departments.find((d) => d.id === r.departmentId);
    return {
      ...r,
      categoryCode: cat?.code,
      categoryName: cat?.name,
      departmentName: dept?.name,
    };
  }

  async listRules(): Promise<RoutingRuleRecord[]> {
    return [...this.rules]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((r) => this.hydrate(r));
  }

  async findRuleById(id: string): Promise<RoutingRuleRecord | null> {
    const r = this.rules.find((item) => item.id === id);
    return r ? this.hydrate(r) : null;
  }

  async findActiveRulesForCategory(
    categoryId: string,
    jurisdictionCode?: string,
  ): Promise<RoutingRuleRecord[]> {
    return this.rules
      .filter((r) => {
        if (!r.isActive || r.categoryId !== categoryId) return false;
        const dept = this.deptRepo.departments.find((d) => d.id === r.departmentId);
        if (!dept?.isActive) return false;
        if (jurisdictionCode) {
          return r.jurisdictionCode === jurisdictionCode || r.jurisdictionCode === null;
        }
        return r.jurisdictionCode === null;
      })
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((r) => this.hydrate(r));
  }

  async createRule(data: {
    categoryId: string;
    departmentId: string;
    jurisdictionCode: string | null;
    priorityOverride: Priority | null;
    sortOrder: number;
    isActive: boolean;
  }): Promise<RoutingRuleRecord> {
    const now = new Date();
    const record: RoutingRuleRecord = {
      id: crypto.randomUUID(),
      ...data,
      createdAt: now,
      updatedAt: now,
    };
    this.rules.push(record);
    return this.hydrate(record);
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
    const r = this.rules.find((item) => item.id === id);
    if (!r) throw new Error('Routing rule not found');
    Object.assign(r, data, { updatedAt: new Date() });
    return this.hydrate(r);
  }
}
