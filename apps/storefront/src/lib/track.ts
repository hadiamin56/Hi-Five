/** Privacy-conscious tracking: no cookies, no PII; only fires if Plausible is configured. */
type Plausible = (e: string, o?: { props?: Record<string, string> }) => void;
export function track(event: string, props?: Record<string, string>) {
  const p = (window as unknown as { plausible?: Plausible }).plausible;
  p?.(event, props ? { props } : undefined);
}
export function initDelegatedTracking() {
  document.addEventListener('click', (e) => {
    const el = (e.target as Element | null)?.closest<HTMLElement>('[data-track]');
    if (el) track(el.dataset.track!, el.dataset.product ? { product: el.dataset.product } : undefined);
  }, { passive: true });
}
