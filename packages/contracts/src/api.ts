import { z } from 'zod';

export const ApiError = z.object({ error: z.object({ code: z.string(), message: z.string(), details: z.unknown().optional(), requestId: z.string().optional() }) });
export type ApiError = z.infer<typeof ApiError>;

export const Page = <T extends z.ZodTypeAny>(item: T) => z.object({ items: z.array(item), nextCursor: z.string().nullable() });

export const PublishRequest = z.object({ draftVersion: z.number().int().nonnegative(), idempotencyKey: z.string().min(8).max(80) });
export const DraftWrite = z.object({ baseVersion: z.number().int().nonnegative(), content: z.unknown() });
export const RoleAssign = z.object({ email: z.string().email(), role: z.enum(['owner', 'editor']) });
export const BackupEnvelope = z.object({ format: z.literal('hifive-backup'), schemaVersion: z.number().int(), exportedAt: z.string(), content: z.unknown() });
