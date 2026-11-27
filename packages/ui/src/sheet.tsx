import * as Dialog from '@radix-ui/react-dialog';
import type { ReactNode } from 'react';
import { cn } from './cn';

/**
 * Bottom sheet on Radix Dialog: focus trap, Esc, scroll lock and aria wiring come from Radix.
 * We add safe-area padding and a drag-handle affordance.
 */
export function Sheet({ open, onOpenChange, title, children, side = 'bottom', returnFocusTo }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; children: ReactNode; side?: 'bottom' | 'center'; returnFocusTo?: React.RefObject<HTMLElement | null>;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="sheet-overlay fixed inset-0 z-[80] bg-ink/55" />
        <Dialog.Content
          aria-describedby={undefined}
          onCloseAutoFocus={(e) => { const t = returnFocusTo?.current; if (t) { e.preventDefault(); t.focus(); } }}
          className={cn(
            'sheet-content fixed z-[81] bg-paper text-ink outline-none',
            side === 'bottom'
              ? 'inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto overscroll-contain rounded-t-[28px] px-5 pt-3 pb-[calc(20px+var(--safe-b))]'
              : 'left-1/2 top-1/2 max-h-[90dvh] w-[min(92vw,720px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[24px] p-6',
          )}
        >
          {side === 'bottom' && <div aria-hidden className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line" />}
          <Dialog.Title className="font-display text-2xl">{title}</Dialog.Title>
          {children}
          <Dialog.Close className="absolute right-3 top-3 grid size-11 place-items-center rounded-full text-ink-soft hover:bg-primary/8 focus-visible:outline-2 focus-visible:outline-accent" aria-label="Close">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M5 5l14 14M19 5L5 19" /></svg>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export { Dialog };
