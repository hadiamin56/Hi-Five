import { createContext, useContext } from 'react';
export type EditKind = 'text' | 'image' | 'product' | 'button' | 'section';

/** True only inside /__preview. Public builds never emit data-edit hooks. */
export const PreviewCtx = createContext(false);
export function useEdit() {
  const on = useContext(PreviewCtx);
  return (path: string, kind: EditKind = 'text'): Record<string, string> => (on ? { 'data-edit': path, 'data-kind': kind } : {});
}
