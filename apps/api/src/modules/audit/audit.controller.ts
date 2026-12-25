import type { Response } from 'express';
import type { StaffAuthenticatedRequest } from '../../middleware/authorize.js';
import type { AuditLogQuery } from './audit.schema.js';
import type { AuditService } from './audit.service.js';

export function createAuditController(auditService: AuditService) {
  return {
    async listLogs(req: StaffAuthenticatedRequest, res: Response): Promise<void> {
      const query = req.query as unknown as AuditLogQuery;
      const result = await auditService.listLogs(query);
      res.status(200).json({ data: result });
    },
  };
}
