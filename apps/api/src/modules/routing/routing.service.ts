import { AppError } from '../../lib/errors.js';
import type { AuditService } from '../audit/audit.service.js';
import type { RoutingRepository } from './routing.repository.js';
import type { CreateRoutingRuleInput, UpdateRoutingRuleInput } from './routing.schema.js';
import { type RoutingRuleDTO, toRoutingRuleDTO } from './routing.types.js';

export class RoutingService {
  private readonly repo: RoutingRepository;
  private readonly auditService: AuditService;

  constructor(repo: RoutingRepository, auditService: AuditService) {
    this.repo = repo;
    this.auditService = auditService;
  }

  async listRules(): Promise<RoutingRuleDTO[]> {
    const rules = await this.repo.listRules();
    return rules.map(toRoutingRuleDTO);
  }

  /**
   * Integration helper for Developer A's report intake (`POST /api/v1/reports`):
   * Returns the highest-priority active department routing suggestion without
   * automatically making final enforcement decisions.
   */
  async suggestDepartment(categoryId: string, jurisdictionCode?: string) {
    const rules = await this.repo.findActiveRulesForCategory(categoryId, jurisdictionCode);
    const exactMatch = jurisdictionCode
      ? rules.find((r) => r.jurisdictionCode === jurisdictionCode)
      : undefined;
    const chosen = exactMatch ?? rules[0] ?? null;
    if (!chosen) return null;
    return {
      ruleId: chosen.id,
      departmentId: chosen.departmentId,
      departmentName: chosen.departmentName ?? null,
      priorityOverride: chosen.priorityOverride,
    };
  }

  async createRule(
    actorUserId: string,
    input: CreateRoutingRuleInput,
  ): Promise<RoutingRuleDTO> {
    const [categoryOk, departmentOk] = await Promise.all([
      this.repo.categoryExists(input.categoryId),
      this.repo.isDepartmentActive(input.departmentId),
    ]);
    if (!categoryOk) {
      throw new AppError(400, 'INVALID_CATEGORY', 'Category does not exist.');
    }
    if (!departmentOk) {
      throw new AppError(
        400,
        'INVALID_DEPARTMENT',
        'Department does not exist or is inactive.',
      );
    }

    const created = await this.repo.createRule({
      categoryId: input.categoryId,
      departmentId: input.departmentId,
      jurisdictionCode: input.jurisdictionCode ?? null,
      priorityOverride: input.priorityOverride ?? null,
      sortOrder: input.sortOrder,
      isActive: input.isActive,
    });

    await this.auditService.record({
      actorUserId,
      action: 'ROUTING_RULE_CREATED',
      resourceType: 'ROUTING_RULE',
      resourceId: created.id,
      metadata: {
        categoryId: created.categoryId,
        departmentId: created.departmentId,
        jurisdictionCode: created.jurisdictionCode,
        isActive: created.isActive,
      },
    });

    return toRoutingRuleDTO(created);
  }

  async updateRule(
    actorUserId: string,
    ruleId: string,
    input: UpdateRoutingRuleInput,
  ): Promise<RoutingRuleDTO> {
    const existing = await this.repo.findRuleById(ruleId);
    if (!existing) {
      throw new AppError(404, 'ROUTING_RULE_NOT_FOUND', 'Routing rule not found.');
    }

    if (input.departmentId) {
      const departmentOk = await this.repo.isDepartmentActive(input.departmentId);
      if (!departmentOk) {
        throw new AppError(
          400,
          'INVALID_DEPARTMENT',
          'Department does not exist or is inactive.',
        );
      }
    }

    const updated = await this.repo.updateRule(ruleId, input);

    await this.auditService.record({
      actorUserId,
      action: 'ROUTING_RULE_UPDATED',
      resourceType: 'ROUTING_RULE',
      resourceId: updated.id,
      metadata: {
        categoryId: updated.categoryId,
        departmentId: updated.departmentId,
        isActive: updated.isActive,
      },
    });

    return toRoutingRuleDTO(updated);
  }
}
