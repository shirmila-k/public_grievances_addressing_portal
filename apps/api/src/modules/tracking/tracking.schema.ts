import { z } from 'zod';

export const trackingLookupSchema = z.object({
  publicReference: z
    .string()
    .trim()
    .min(5, 'Enter a valid CivicSignal reference number.')
    .max(30, 'Reference number is too long.')
    .transform((value) => value.toUpperCase()),
  trackingToken: z
    .string()
    .trim()
    .min(20, 'Enter the valid high-entropy tracking token.')
    .max(200, 'Tracking token is too long.'),
});

export type TrackingLookupInput = z.infer<typeof trackingLookupSchema>;
