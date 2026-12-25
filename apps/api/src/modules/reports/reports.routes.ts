import { Router, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import {
  type AuthenticatedRequest,
  createAuthenticateMiddleware,
} from '../../middleware/authenticate.js';
import { verifyCsrf } from '../../middleware/csrf.js';
import {
  citizenReadLimiter,
  evidenceAccessLimiter,
  reportSubmissionLimiter,
} from '../../middleware/rate-limit.js';
import { validateBody } from '../../middleware/validate.js';
import { AppError } from '../../lib/errors.js';
import {
  MAX_EVIDENCE_FILES,
  MAX_VIDEO_SIZE_BYTES,
} from '../../lib/file-validation.js';
import type { AuthService } from '../auth/auth.service.js';
import {
  createReportSchema,
  listMyReportsQuerySchema,
  updateConfidentialitySchema,
  type CreateReportInput,
  type UpdateConfidentialityInput,
} from './reports.schema.js';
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

  // List reports belonging strictly to the authenticated citizen (filter, search, pagination)
  router.get(
    '/mine',
    authenticate,
    citizenReadLimiter,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const parsedQuery = listMyReportsQuerySchema.safeParse(req.query);
        if (!parsedQuery.success) {
          next(
            new AppError(
              400,
              'VALIDATION_ERROR',
              'Invalid filter or pagination parameters.',
            ),
          );
          return;
        }
        const result = await reportsService.listReportsForCitizen({
          reporterUserId: req.user!.id,
          ...parsedQuery.data,
        });
        res.status(200).json({ data: result });
      } catch (error) {
        next(error);
      }
    },
  );

  // View a single report (strictly owner-only, never leaks internal IDs or storage paths)
  router.get(
    '/:publicReference',
    authenticate,
    citizenReadLimiter,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const publicReference = String(req.params.publicReference ?? '');
        const report = await reportsService.getReportForOwner(
          publicReference,
          req.user!.id,
        );
        res.status(200).json({ data: { report } });
      } catch (error) {
        next(error);
      }
    },
  );

  // Update confidentiality preference (strictly owner-only + CSRF + audit event)
  router.patch(
    '/:publicReference/confidentiality',
    authenticate,
    verifyCsrf,
    citizenReadLimiter,
    validateBody(updateConfidentialitySchema),
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const publicReference = String(req.params.publicReference ?? '');
        const input = req.body as UpdateConfidentialityInput;
        const report = await reportsService.updateConfidentiality({
          publicReference,
          reporterUserId: req.user!.id,
          confidentialityMode: input.confidentialityMode,
        });
        res.status(200).json({
          data: {
            report,
            message: 'Confidentiality preference updated.',
          },
        });
      } catch (error) {
        next(error);
      }
    },
  );

  // View privacy summary & non-PII identity-access audit events for an owned report
  router.get(
    '/:publicReference/privacy',
    authenticate,
    citizenReadLimiter,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const publicReference = String(req.params.publicReference ?? '');
        const summary = await reportsService.getReportPrivacySummary(
          publicReference,
          req.user!.id,
        );
        res.status(200).json({ data: summary });
      } catch (error) {
        next(error);
      }
    },
  );

  // Issue a short-lived authorized access link for a private evidence file
  router.post(
    '/:publicReference/evidence/:evidenceId/access',
    authenticate,
    verifyCsrf,
    evidenceAccessLimiter,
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

  router.get(
    '/access/:evidenceId',
    authenticate,
    evidenceAccessLimiter,
    async (req: AuthenticatedRequest, res, next) => {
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
    },
  );

  return router;
}
