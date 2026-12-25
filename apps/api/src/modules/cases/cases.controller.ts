import type { Response } from 'express';
import type { StaffAuthenticatedRequest } from '../../middleware/authorize.js';
import type {
  AddCaseNoteInput,
  AssignCaseInput,
  EligibleReviewersQuery,
  EvidenceAccessRequestInput,
  StaffReportsQuery,
  UpdateCaseStatusInput,
} from './cases.schema.js';
import type { CasesService } from './cases.service.js';

export function createCasesController(service: CasesService) {
  return {
    async getDashboardSummary(req: StaffAuthenticatedRequest, res: Response): Promise<void> {
      const summary = await service.getDashboardSummary(req.staff!);
      res.status(200).json({ data: { summary } });
    },

    async listEligibleReviewers(req: StaffAuthenticatedRequest, res: Response): Promise<void> {
      const query = req.query as unknown as EligibleReviewersQuery;
      const reviewers = await service.listEligibleReviewers(req.staff!, query.departmentId);
      res.status(200).json({ data: { reviewers } });
    },

    async listReports(req: StaffAuthenticatedRequest, res: Response): Promise<void> {
      const query = req.query as unknown as StaffReportsQuery;
      const result = await service.listReports(req.staff!, query);
      res.status(200).json({ data: result });
    },

    async getReportDetail(req: StaffAuthenticatedRequest, res: Response): Promise<void> {
      const report = await service.getReportDetail(req.staff!, String(req.params.id));
      res.status(200).json({ data: { report } });
    },

    async updateStatus(req: StaffAuthenticatedRequest, res: Response): Promise<void> {
      const input = req.body as UpdateCaseStatusInput;
      const result = await service.updateStatus(req.staff!, String(req.params.id), input);
      res.status(200).json({ data: result });
    },

    async assignCase(req: StaffAuthenticatedRequest, res: Response): Promise<void> {
      const input = req.body as AssignCaseInput;
      const result = await service.assignCase(req.staff!, String(req.params.id), input);
      res.status(200).json({ data: result });
    },

    async addNote(req: StaffAuthenticatedRequest, res: Response): Promise<void> {
      const input = req.body as AddCaseNoteInput;
      const event = await service.addNote(req.staff!, String(req.params.id), input);
      res.status(201).json({ data: { event } });
    },

    async requestEvidenceAccess(
      req: StaffAuthenticatedRequest,
      res: Response,
    ): Promise<void> {
      const input = req.body as EvidenceAccessRequestInput;
      const access = await service.requestEvidenceAccess(
        req.staff!,
        String(req.params.id),
        input,
      );
      res.status(200).json({ data: { access } });
    },
  };
}
