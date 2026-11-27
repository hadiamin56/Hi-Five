import type { MediaAsset, Product } from '@hifive/contracts';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from './api';
import type { Me } from './auth';

export const qk = { me: ['me'], draft: ['draft'], products: (f: object) => ['products', f], media: (f: object) => ['media', f], enquiries: (f: object) => ['enquiries', f], status: ['status'], revisions: ['revisions'], users: ['users'], audit: ['audit'] } as const;
const qs = (o: Record<string, unknown>) => { const p = new URLSearchParams(); Object.entries(o).forEach(([k, v]) => v !== undefined && v !== '' && v !== null && p.set(k, String(v))); const s = p.toString(); return s ? `?${s}` : ''; };

export const useMe = () => useQuery({ queryKey: qk.me, queryFn: () => api<{ user: Me }>('/v1/auth/me').then((r) => r.user), retry: false, staleTime: 5 * 60_000 });
export interface DraftRes { version: number; updatedAt: string; updatedBy: string; content: import('@hifive/contracts').Content; published: { activeVersion: number; publishedAt: string; publishedBy: string } | null }
export const useDraft = () => useQuery({ queryKey: qk.draft, queryFn: () => api<DraftRes>('/v1/admin/draft'), staleTime: Infinity, refetchOnWindowFocus: false });
export const useStatus = () => useQuery({ queryKey: qk.status, queryFn: () => api<{ state: { version: number; publishedAt: string; publishedBy: string } | null; events: { id: string; type: string; status: string; attempts: number; lastError: string | null }[] }>('/v1/admin/publishing/status'), refetchInterval: (q) => (q.state.data?.events.some((e) => e.status !== 'dead') ? 4000 : 30_000) });

type Page<T> = { items: T[]; nextCursor: string | null };
export type ProductRow = Product & { rev: number; updatedAt: string };
export const useProducts = (f: { status?: string; categoryId?: string; q?: string; sort?: string; dir?: string }) =>
  useInfiniteQuery({ queryKey: qk.products(f), initialPageParam: '', queryFn: ({ pageParam }) => api<Page<ProductRow>>(`/v1/admin/products${qs({ ...f, limit: 25, cursor: pageParam })}`), getNextPageParam: (l) => l.nextCursor ?? undefined, placeholderData: (p) => p });
export const useMedia = (q: string) => useInfiniteQuery({ queryKey: qk.media({ q }), initialPageParam: '', queryFn: ({ pageParam }) => api<Page<MediaAsset>>(`/v1/admin/media${qs({ q, limit: 30, cursor: pageParam })}`), getNextPageParam: (l) => l.nextCursor ?? undefined, refetchInterval: (q2) => (q2.state.data?.pages.some((p) => p.items.some((m) => m.status === 'processing')) ? 3000 : false) });
export interface EnquiryRow { id: string; name: string; phone: string; email?: string; topic: string; message: string; productId?: string; status: 'new' | 'contacted' | 'closed' | 'spam'; createdAt: string }
export const useEnquiries = (f: { status?: string; q?: string }) => useInfiniteQuery({ queryKey: qk.enquiries(f), initialPageParam: '', queryFn: ({ pageParam }) => api<Page<EnquiryRow>>(`/v1/admin/enquiries${qs({ ...f, limit: 25, cursor: pageParam })}`), getNextPageParam: (l) => l.nextCursor ?? undefined });

/** Mutation helper: invalidates given keys, surfaces ApiError message. */
export function useAct<A, R = unknown>(fn: (a: A) => Promise<R>, invalidate: readonly (readonly unknown[])[] = [], onOk?: (r: R) => void) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: (r) => { invalidate.forEach((k) => qc.invalidateQueries({ queryKey: k as unknown[] })); onOk?.(r); } });
}
export const errText = (e: unknown) => (e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Something went wrong');
