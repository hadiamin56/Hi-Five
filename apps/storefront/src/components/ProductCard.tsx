import type { Content, Product } from '@hifive/contracts';
import { priceLabel, productMessage, whatsappUrl } from '@hifive/contracts';
import { Picture } from './Picture';
import { useEdit } from './preview';

const AVAIL = { 'in-season': 'Available', 'pre-booking': 'Pre-booking', 'out-of-stock': 'Out of stock' } as const;

export function ProductCard({ p, site, index = 0, sizes = '(max-width: 860px) 50vw, 25vw', reveal = true }: { p: Product; site: Content['site']; index?: number; sizes?: string; reveal?: boolean }) {
  const edit = useEdit();
  const wa = whatsappUrl(site, productMessage(site, p));
  const ask = priceLabel(site, p) === 'Ask on WhatsApp';
  return (
    <article className="group relative flex flex-col" {...(reveal ? { 'data-reveal': '' } : {})} style={{ ['--reveal-delay' as string]: `${(index % 4) * 60}ms` }} {...edit(`products.${p.id}`, 'product')}>
      <div className="photo aspect-[4/5]">
        <Picture image={p.image} sizes={sizes} maxWidth={800} className="transition-transform duration-[var(--duration-slow)] ease-[var(--ease-out-soft)] group-hover:scale-[1.03]" />
        <span className="chip !left-3 !top-3 !bottom-auto" data-avail={p.availability}>{AVAIL[p.availability]}</span>
      </div>
      <div className="flex flex-1 flex-col gap-1 px-1 pt-3">
        <h3 className="font-display text-[1.05rem] leading-tight md:text-xl">
          <a href={`/product/${p.id}`} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-offset-2">{p.name}</a>
        </h3>
        <p className={ask ? 'text-sm text-ink-soft' : 'text-[15px] font-semibold text-primary'}>{priceLabel(site, p)}</p>
      </div>
      <a href={wa} target="_blank" rel="noopener" data-track="whatsapp_product" data-product={p.id} aria-label={`Ask on WhatsApp about ${p.name}`}
        className="relative z-10 mt-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-full border-[1.5px] border-primary/70 px-4 text-sm font-semibold text-primary transition-colors hover:bg-primary hover:text-paper focus-visible:outline-accent">
        <WhatsAppIcon /> <span className="md:hidden" aria-hidden>WhatsApp</span><span className="hidden md:inline" aria-hidden>Ask on WhatsApp</span>
      </a>
    </article>
  );
}

export const WhatsAppIcon = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12.04 2A9.9 9.9 0 0 0 3.6 17.1L2 22l5-1.5A9.9 9.9 0 1 0 12.04 2Zm0 1.8a8.1 8.1 0 1 1-4.2 15l-.3-.2-2.9.9.9-2.8-.2-.3A8.1 8.1 0 0 1 12.04 3.8Zm-3 3.7c-.2 0-.5.1-.7.4-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.2 5 4.4 2.4.9 2.9.7 3.4.7.5-.1 1.7-.7 1.9-1.4.2-.7.2-1.2.2-1.4l-.5-.3-1.8-.9c-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1-.3-.1-1.1-.4-2.1-1.3-.8-.7-1.3-1.500-1.500-1.800-.1-.3 0-.4.100-.5l.4-.5.3-.4v-.5l-.8-1.900c-.2-.5-.4-.4-.6-.4h-.5Z" /></svg>
);
