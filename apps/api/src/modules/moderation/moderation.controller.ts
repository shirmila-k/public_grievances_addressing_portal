import type { Response } from 'express';
import type { StaffAuthenticatedRequest } from '../../middleware/authorize.js';
import type { ModerateEvidenceInput, ModerateReportInput } from './moderation.schema.js';
import type { ModerationService } from './moderation.service.js';

export function createModerationController(service: ModerationService) {
  return {
    async getQueue(_req: StaffAuthenticatedRequest, res: Response): Promise<void> {
      const queue = await service.getQueue();
      res.status(200).json({ data: queue });
    },

    async moderateReport(req: StaffAuthenticatedRequest, res: Response): Promise<void> {
      const input = req.body as ModerateReportInput;
      const report = await service.moderateReport(
        req.staff!.userId,
        String(req.params.id),
        input,
      );
      res.status(200).json({ data: { report } });
    },

    async moderateEvidence(req: StaffAuthenticatedRequest, res: Response): Promise<void> {
      const input = req.body as ModerateEvidenceInput;
      const evidence = await service.moderateEvidence(
        req.staff!.userId,
        String(req.params.id),
        input,
      );
      res.status(200).json({ data: { evidence } });
    },
  };
}
