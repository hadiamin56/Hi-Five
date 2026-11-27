import type { Content, DraftContent } from '@hifive/contracts';
import { create } from 'zustand';
import { setIn, type Path } from '../lib/paths';

export type Viewport = 'desktop' | 'tablet' | 'mobile';
export type SaveState = 'idle' | 'dirty' | 'saving' | 'saved' | 'conflict' | 'error';
const HISTORY = 100; const COALESCE_MS = 800;

interface S {
  draft: DraftContent | null; version: number;
  past: DraftContent[]; future: DraftContent[]; lastKey: string; lastAt: number;
  save: SaveState; saveError: string | null;
  selected: string | null; page: 'home' | 'shop'; viewport: Viewport;
  load: (d: DraftContent, version: number) => void;
  edit: (path: Path, value: unknown, key?: string) => void;
  replace: (next: DraftContent, key?: string) => void;
  undo: () => void; redo: () => void;
  saved: (version: number) => void; setSave: (s: SaveState, err?: string | null) => void;
  select: (p: string | null) => void; setPage: (p: 'home' | 'shop') => void; setViewport: (v: Viewport) => void;
}

/** Editor/client state only. Server state (what the API holds) is in TanStack Query; they meet in `load`/`saved`. */
export const useEditor = create<S>((set, get) => ({
  draft: null, version: 0, past: [], future: [], lastKey: '', lastAt: 0, save: 'idle', saveError: null, selected: null, page: 'home', viewport: 'desktop',
  load: (draft, version) => set({ draft, version, past: [], future: [], save: 'idle', saveError: null }),
  edit: (path, value, key) => { const d = get().draft; if (d) get().replace(setIn(d, path, value), key ?? path.join('.')); },
  replace: (next, key = '') => {
    const { draft, past, lastKey, lastAt } = get(); if (!draft) return;
    const now = Date.now(); const coalesce = key !== '' && key === lastKey && now - lastAt < COALESCE_MS;
    set({ draft: next, past: coalesce ? past : [...past, draft].slice(-HISTORY), future: [], lastKey: key, lastAt: now, save: 'dirty' });
  },
  undo: () => { const { past, draft, future } = get(); const prev = past.at(-1); if (!prev || !draft) return; set({ draft: prev, past: past.slice(0, -1), future: [draft, ...future], lastKey: '', save: 'dirty' }); },
  redo: () => { const { future, draft, past } = get(); const nx = future[0]; if (!nx || !draft) return; set({ draft: nx, future: future.slice(1), past: [...past, draft], lastKey: '', save: 'dirty' }); },
  saved: (version) => set({ version, save: 'saved', saveError: null }),
  setSave: (save, saveError = null) => set({ save, saveError }),
  select: (selected) => set({ selected }), setPage: (page) => set({ page }), setViewport: (viewport) => set({ viewport }),
}));
export const fullContent = (d: DraftContent, products: Content['products']): Content => ({ ...d, products });
