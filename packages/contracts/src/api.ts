import { z } from 'zod';

export const ApiError = z.object({ error: z.object({ code: z.string(), message: z.string(), details: z.unknown().optional(), requestId: z.string().optional() }) });
export type ApiError = z.infer<typeof ApiError>;

export const Page = <T extends z.ZodTypeAny>(item: T) => z.object({ items: z.array(item), nextCursor: z.string().nullable() });

export const PublishRequest = z.object({ draftVersion: z.number().int().nonnegative(), idempotencyKey: z.string().min(8).max(80) });
export const DraftWrite = z.object({ baseVersion: z.number().int().nonnegative(), content: z.unknown() });
export const RoleAssign = z.object({ email: z.string().email(), role: z.enum(['owner', 'editor']) });
export const BackupEnvelope = z.object({ format: z.literal('hifive-backup'), schemaVersion: z.number().int(), exportedAt: z.string(), content: z.unknown() });

export const ProductWrite = z.object({ rev: z.number().int().nonnegative().optional() });
export const BulkAction = z.object({ ids: z.array(z.string()).min(1).max(100), action: z.enum(['hide', 'show', 'archive', 'restore']) });
export const ReorderBody = z.object({ ids: z.array(z.string()).min(1).max(400) });
export const EnquiryPatch = z.object({ status: z.enum(['new', 'contacted', 'closed', 'spam']) });
export const SessionBody = z.object({ idToken: z.string().min(20).max(4096) });
export const UploadRequest = z.object({ filename: z.string().min(1).max(160), contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']), size: z.number().int().positive().max(12 * 1024 * 1024) });
export const MediaPatch = z.object({ alt: z.string().max(240).optional(), caption: z.string().max(120).optional(), tags: z.array(z.string().max(30)).max(10).optional() });
