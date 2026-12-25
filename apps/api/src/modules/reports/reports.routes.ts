import { Router, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import {
  type AuthenticatedRequest,
  createAuthenticateMiddleware,
} from '../../middleware/authenticate.js';
import { verifyCsrf } from '../../middleware/csrf.js';
import { reportSubmissionLimiter } from '../../middleware/rate-limit.js';
import { validateBody } from '../../middleware/validate.js';
import { AppError } from '../../lib/errors.js';
import {
  MAX_EVIDENCE_FILES,
  MAX_VIDEO_SIZE_BYTES,
} from '../../lib/file-validation.js';
import type { AuthService } from '../auth/auth.service.js';
import { createReportSchema, type CreateReportInput } from './reports.schema.js';
import type { ReportsService } from './reports.service.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: MAX_EVIDENCE_FILES,
    fileSize: MAX_VIDEO_SIZE_BYTES,
    fields: 20,
    fieldSize: 32 * 1024,
  },
});

/**
 * Parses `multipart/form-data` only when applicable so JSON requests
 * (reports without files) continue to work seamlessly.
 */
function parseOptionalMultipart(req: Request, res: Response, next: NextFunction): void {
  const contentType = req.headers['content-type'] ?? '';
  if (!contentType.toLowerCase().includes('multipart/form-data')) {
    next();
    return;
  }

  upload.array('evidence', MAX_EVIDENCE_FILES)(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        next(
          new AppError(
            413,
            'FILE_TOO_LARGE',
            'One of the uploaded files exceeds the maximum allowed size (5 MB images, 25 MB videos).',
          ),
        );
        return;
      }
      if (err.code === 'LIMIT_FILE_COUNT') {
        next(
          new AppError(
            400,
            'TOO_MANY_FILES',
            `You can attach up to ${MAX_EVIDENCE_FILES} files per report.`,
          ),
        );
        return;
      }
      next(new AppError(400, 'UPLOAD_ERROR', 'Unable to process uploaded files.'));
      return;
    }

    next(err);
  });
}

export function createReportsRouter(
  authService: AuthService,
  reportsService: ReportsService,
): Router {
  const router = Router();
  const authenticate = createAuthenticateMiddleware(authService);

  // Submit a new civic issue report (authenticated citizen only)
  router.post(
    '/',
    authenticate,
    verifyCsrf,
    reportSubmissionLimiter,
    parseOptionalMultipart,
    validateBody(createReportSchema),
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const input = req.body as CreateReportInput;
        const rawFiles = Array.isArray(req.files) ? req.files : [];

        const result = await reportsService.createReport({
          reporterUserId: req.user!.id,
          input,
          files: rawFiles.map((file) => ({
            originalname: file.originalname,
            buffer: file.buffer,
            size: file.size,
          })),
        });

        res.status(201).json({ data: result });
      } catch (error) {
        next(error);
      }
    },
  );

  // List reports belonging strictly to the authenticated citizen
  router.get('/mine', authenticate, async (req: AuthenticatedRequest, res, next) => {
    try {
      const reports = await reportsService.listReportsForCitizen(req.user!.id);
      const safeReports = reports.map((report) => ({
        publicReference: report.publicReference,
        title: report.title,
        categoryCode: report.categoryCode,
        status: report.status,
        locationText: report.locationText,
        confidentialityMode: report.confidentialityMode,
        evidenceCount: report.evidence?.length ?? 0,
        evidence: (report.evidence ?? []).map((item) => ({
          id: item.id,
          originalFilename: item.originalFilename,
          mimeType: item.mimeType,
          sizeBytes: item.sizeBytes,
          moderationStatus: item.moderationStatus,
        })),
        submittedAt: report.createdAt.toISOString(),
        updatedAt: report.updatedAt.toISOString(),
      }));
      res.status(200).json({ data: { reports: safeReports } });
    } catch (error) {
      next(error);
    }
  });

  // Issue a short-lived authorized access link for a private evidence file
  router.post(
    '/:publicReference/evidence/:evidenceId/access',
    authenticate,
    verifyCsrf,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const publicReference = String(req.params.publicReference ?? '');
        const evidenceId = String(req.params.evidenceId ?? '');
        const link = await reportsService.createEvidenceAccessLink({
          publicReference,
          evidenceId,
          userId: req.user!.id,
        });
        res.status(200).json({ data: link });
      } catch (error) {
        next(error);
      }
    },
  );

  return router;
}

export function createEvidenceAccessRouter(
  authService: AuthService,
  reportsService: ReportsService,
): Router {
  const router = Router();
  const authenticate = createAuthenticateMiddleware(authService);

  router.get('/access/:evidenceId', authenticate, async (req: AuthenticatedRequest, res, next) => {
    try {
      const evidenceId = String(req.params.evidenceId ?? '');
      const expires = Number(req.query.expires);
      const signature = typeof req.query.sig === 'string' ? req.query.sig : '';

      const file = await reportsService.readAuthorizedEvidence({
        evidenceId,
        userId: req.user!.id,
        expires,
        signature,
      });

      res.setHeader('Content-Type', file.mimeType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.setHeader(
        'Content-Disposition',
        `inline; filename="${file.originalFilename.replace(/"/g, '_')}"`,
      );
      res.status(200).send(file.buffer);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
