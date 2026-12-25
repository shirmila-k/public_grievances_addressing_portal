import type { Response } from 'express';
import type { StaffAuthenticatedRequest } from '../../middleware/authorize.js';
import type { AnalyticsSummaryQuery } from './analytics.schema.js';
import type { AnalyticsService } from './analytics.service.js';

export function createAnalyticsController(service: AnalyticsService) {
  return {
    async getSummary(req: StaffAuthenticatedRequest, res: Response): Promise<void> {
      const query = req.query as unknown as AnalyticsSummaryQuery;
      const summary = await service.getSummary(query);
      res.status(200).json({ data: { summary } });
    },
  };
}
