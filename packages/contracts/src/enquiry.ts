import { z } from 'zod';

export const EnquiryInput = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().regex(/^\+?[0-9 ()-]{8,18}$/, 'Enter a valid phone number'),
  email: z.string().trim().email().max(120).optional().or(z.literal('').transform(() => undefined)),
  topic: z.enum(['plants', 'orchard-setup', 'consultancy', 'other']),
  message: z.string().trim().min(10).max(1500),
  productId: z.string().max(80).optional(),
  turnstileToken: z.string().min(1).max(2048),
  /** honeypot: must stay empty */
  website: z.string().max(0).optional(),
});
export type EnquiryInput = z.infer<typeof EnquiryInput>;

export const ENQUIRY_STATUSES = ['new', 'contacted', 'closed', 'spam'] as const;
export const EnquiryStatus = z.enum(ENQUIRY_STATUSES);
export type EnquiryStatus = z.infer<typeof EnquiryStatus>;

export const Enquiry = EnquiryInput.omit({ turnstileToken: true, website: true }).extend({
  id: z.string(), status: EnquiryStatus, createdAt: z.string(), updatedAt: z.string(),
});
export type Enquiry = z.infer<typeof Enquiry>;
