import { z } from 'zod';
import { paginationQuerySchema, uuidSchema } from '../../contracts/enums.js';

export const auditLogQuerySchema = paginationQuerySchema.extend({
  action: z.string().trim().min(1).max(100).optional(),
  resourceType: z.string().trim().min(1).max(80).optional(),
  resourceId: uuidSchema.optional(),
  actorUserId: uuidSchema.optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type AuditLogQuery = z.infer<typeof auditLogQuerySchema>;
