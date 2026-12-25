import type { Response } from 'express';
import type { StaffAuthenticatedRequest } from '../../middleware/authorize.js';
import type { CreateRoutingRuleInput, UpdateRoutingRuleInput } from './routing.schema.js';
import type { RoutingService } from './routing.service.js';

export function createRoutingController(service: RoutingService) {
  return {
    async listRules(_req: StaffAuthenticatedRequest, res: Response): Promise<void> {
      const routingRules = await service.listRules();
      res.status(200).json({ data: { routingRules } });
    },

    async createRule(req: StaffAuthenticatedRequest, res: Response): Promise<void> {
      const input = req.body as CreateRoutingRuleInput;
      const routingRule = await service.createRule(req.staff!.userId, input);
      res.status(201).json({ data: { routingRule } });
    },

    async updateRule(req: StaffAuthenticatedRequest, res: Response): Promise<void> {
      const input = req.body as UpdateRoutingRuleInput;
      const routingRule = await service.updateRule(
        req.staff!.userId,
        String(req.params.id),
        input,
      );
      res.status(200).json({ data: { routingRule } });
    },
  };
}
