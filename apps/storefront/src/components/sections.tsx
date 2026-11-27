import type { Content } from '@hifive/contracts';
import { whatsappUrl } from '@hifive/contracts';
import { addressLine, mapsDirections, telHref } from '../lib/util';
import { Picture } from './Picture';
import { ProductCard, WhatsAppIcon } from './ProductCard';
import { useEdit } from './preview';

type P = { c: Content };
const btn = 'inline-flex min-h-13 items-center justify-center gap-2 rounded-full px-8 text-base font-semibold transition-colors duration-[var(--duration-base)] focus-visible:outline-accent';

export function Announcement({ c }: P) {
  const edit = useEdit(); const a = c.site.announcement;
  if (!a.enabled) return null;
  return (
    <div className="bg-primary-deep text-paper" {...edit('site.announcement.text', 'text')}>
      <div className="wrap flex min-h-10 items-center justify-center py-2 text-center text-[13px] font-medium">
        {a.href ? <a href={a.href} className="underline-offset-4 hover:underline">{a.text}</a> : a.text}
      </div>
    </div>
  );
}

export function Hero({ c }: P) {
  const edit = useEdit(); const h = c.home.hero;
  return (
    <section className="relative" aria-labelledby="hero-title" {...edit('home.sections.hero', 'section')}>
      <div className="wrap grid items-center gap-10 pb-12 pt-8 md:grid-cols-12 md:gap-12 md:pb-20 md:pt-14">
        <div className="md:col-span-5">
          <p className="eyebrow" data-reveal {...edit('home.hero.eyebrow')}>{h.eyebrow}</p>
          <h1 id="hero-title" className="h1 mt-4" data-reveal style={{ ['--reveal-delay' as string]: '60ms' }} {...edit('home.hero.title')}>{h.title}</h1>
          <p className="lead mt-5" data-reveal style={{ ['--reveal-delay' as string]: '120ms' }} {...edit('home.hero.lead')}>{h.lead}</p>
          <div className="mt-7 flex flex-wrap gap-3" data-reveal style={{ ['--reveal-delay' as string]: '180ms' }}>
            <a href={h.primaryCta.href} className={`${btn} bg-primary text-paper hover:bg-primary-deep`} {...edit('home.hero.primaryCta', 'button')}>{h.primaryCta.label}</a>
            <a href={h.secondaryCta.href} className={`${btn} border-[1.5px] border-primary/70 text-primary hover:bg-primary hover:text-paper`} {...edit('home.hero.secondaryCta', 'button')}>{h.secondaryCta.label}</a>
          </div>
          <ul className="mt-6 flex flex-wrap gap-2" role="list" aria-label="Highlights">{h.chips.map((t) => <li key={t} className="chip chip-outline">{t}</li>)}</ul>
        </div>
        <div className="relative md:col-span-7">
          <div className="photo aspect-[16/10]" {...edit('home.hero.image', 'image')}>
            <Picture image={h.image} priority sizes="(max-width: 860px) 100vw, 640px" />
            {h.image.caption && <span className="chip">{h.image.caption}</span>}
          </div>
          {h.inset && (
            <div className="photo absolute -bottom-6 right-3 hidden aspect-[4/3] w-[34%] border-[5px] border-cream sm:block md:-right-3" {...edit('home.hero.inset', 'image')}>
              <Picture image={h.inset} priority sizes="220px" />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export function Stats({ c }: P) {
  const edit = useEdit();
  return (
    <section aria-label="At a glance" className="bg-primary text-paper" {...edit('home.sections.stats', 'section')}>
      <dl className="wrap grid grid-cols-2 gap-y-6 py-8 md:grid-cols-4 md:py-10">
        {c.home.stats.map((s, i) => (
          <div key={i} className="flex flex-col px-2 md:border-l md:border-paper/20 md:pl-8 md:first:border-0 md:first:pl-0" data-reveal style={{ ['--reveal-delay' as string]: `${i * 70}ms` }}>
            <dt className="order-2 text-[13px] text-paper/75">{s.label}</dt>
            <dd className="order-1 font-display text-3xl md:text-4xl" {...edit(`home.stats.${i}.value`)}>{s.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function Featured({ c }: P) {
  const edit = useEdit();
  return (
    <section className="section" aria-labelledby="featured-h" {...edit('home.sections.featured', 'section')}>
      <div className="wrap">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div><p className="eyebrow">The collection</p><h2 id="featured-h" className="h2 mt-3">Everything an orchard needs</h2></div>
          <a href="/shop" className="font-semibold text-primary underline decoration-accent decoration-2 underline-offset-[6px]">View all products →</a>
        </div>
        <ul className="snap-row no-scrollbar mt-10 md:mt-12 md:grid md:grid-cols-5 md:overflow-visible md:px-0 md:m-0 md:mt-12" role="list">
          {c.categories.map((cat, i) => (
            <li key={cat.id} className="w-[68vw] max-w-[300px] md:w-auto md:max-w-none" data-reveal style={{ ['--reveal-delay' as string]: `${i * 70}ms` }} {...edit(`categories.${cat.id}`, 'product')}>
              <a href={`/category/${cat.id}`} className="group block">
                <div className="photo aspect-[5/6]">
                  <Picture image={cat.image} sizes="(max-width: 860px) 68vw, 20vw" className="transition-transform duration-[var(--duration-slow)] ease-[var(--ease-out-soft)] group-hover:scale-[1.04]" />
                </div>
                <h3 className="mt-3 font-display text-lg">{cat.name}</h3>
                <p className="mt-1 text-sm text-ink-soft">{cat.blurb}</p>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Why({ c }: P) {
  const edit = useEdit();
  return (
    <section className="section" aria-labelledby="why-h" {...edit('home.sections.why', 'section')}>
      <div className="wrap grid gap-10 md:grid-cols-12">
        <div className="md:col-span-4"><p className="eyebrow">Why Hi-Five</p><h2 id="why-h" className="h2 mt-3">Grown for the modern orchard</h2></div>
        <ol className="grid gap-x-10 gap-y-8 sm:grid-cols-2 md:col-span-8">
          {c.home.why.map((w, i) => (
            <li key={i} className="border-t border-line pt-5" data-reveal style={{ ['--reveal-delay' as string]: `${i * 70}ms` }}>
              <span className="font-display text-sm text-accent">0{i + 1}</span>
              <h3 className="mt-2 text-xl" {...edit(`home.why.${i}.title`)}>{w.title}</h3>
              <p className="mt-2 text-ink-soft" {...edit(`home.why.${i}.body`)}>{w.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function Seasonal({ c }: P) {
  const edit = useEdit(); const s = c.home.seasonal;
  const items = s.productIds.map((id) => c.products.find((p) => p.id === id)).filter((p): p is NonNullable<typeof p> => !!p);
  if (!items.length) return null;
  return (
    <section className="section bg-paper" aria-labelledby="seasonal-h" {...edit('home.sections.seasonal', 'section')}>
      <div className="wrap">
        <p className="eyebrow">In season</p>
        <h2 id="seasonal-h" className="h2 mt-3" {...edit('home.seasonal.title')}>{s.title}</h2>
        <p className="lead mt-4" {...edit('home.seasonal.lead')}>{s.lead}</p>
        <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 md:gap-x-6">
          {items.map((p, i) => <ProductCard key={p.id} p={p} site={c.site} index={i} />)}
        </div>
      </div>
    </section>
  );
}

export function Training({ c }: P) {
  const edit = useEdit(); const t = c.home.training;
  return (
    <section className="section bg-primary-soft/60" aria-labelledby="training-h" {...edit('home.sections.training', 'section')}>
      <div className="wrap grid items-center gap-8 md:grid-cols-12 md:gap-14">
        <div className="photo aspect-[16/10] md:col-span-6" data-reveal {...edit('home.training.image', 'image')}><Picture image={t.image} sizes="(max-width: 860px) 100vw, 560px" /></div>
        <div className="md:col-span-6">
          <p className="eyebrow" {...edit('home.training.eyebrow')}>{t.eyebrow}</p>
          <h2 id="training-h" className="h2 mt-3" {...edit('home.training.title')}>{t.title}</h2>
          <p className="lead mt-4" {...edit('home.training.lead')}>{t.lead}</p>
          <ul className="mt-5 grid gap-2" role="list">{t.points.map((p, i) => <li key={i} className="flex items-start gap-3"><span aria-hidden className="mt-1 grid size-5 shrink-0 place-items-center rounded-full bg-primary text-[11px] text-paper">✓</span><span {...edit(`home.training.points.${i}`)}>{p}</span></li>)}</ul>
          <a href={t.cta.href} className={`${btn} mt-7 bg-primary text-paper hover:bg-primary-deep`} {...edit('home.training.cta', 'button')}>{t.cta.label}</a>
        </div>
      </div>
    </section>
  );
}

export function Fruit({ c }: P) {
  const edit = useEdit(); const f = c.home.fruit;
  return (
    <section className="section bg-paper" aria-labelledby="fruit-h" {...edit('home.sections.fruit', 'section')}>
      <div className="wrap">
        <div className="max-w-2xl"><p className="eyebrow">Plants</p><h2 id="fruit-h" className="h2 mt-3" {...edit('home.fruit.title')}>{f.title}</h2><p className="lead mt-3" {...edit('home.fruit.lead')}>{f.lead}</p></div>
        <ul className="mt-9 grid grid-cols-2 gap-3 sm:grid-cols-4 md:gap-5" role="list">
          {f.items.map((it, i) => (
            <li key={it.name} data-reveal style={{ ['--reveal-delay' as string]: `${(i % 4) * 60}ms` }} {...edit(`home.fruit.items.${i}`, 'product')}>
              <a href={it.href} className="group relative block overflow-hidden rounded-[var(--radius-card)] bg-primary-soft focus-visible:outline-offset-2">
                {it.image ? <div className="photo aspect-[4/3] !rounded-none"><Picture image={it.image} sizes="(max-width: 860px) 46vw, 280px" className="transition-transform duration-[var(--duration-slow)] ease-[var(--ease-out-soft)] group-hover:scale-[1.05]" /></div>
                  : <div className="grid aspect-[4/3] place-content-center gap-1 border-2 border-dashed border-primary/30 bg-primary-soft/50 text-center text-primary"><span className="font-display text-xl">{it.name}</span><span className="text-sm font-semibold underline underline-offset-4">Ask availability →</span></div>}
                {it.image && <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/70 to-transparent px-3 pb-2.5 pt-8 font-display text-lg text-paper">{it.name}</span>}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Packages({ c, bg = 'bg-cream' }: P & { bg?: string }) {
  const edit = useEdit();
  return (
    <section className={`section ${bg}`} aria-labelledby="pkg-h" {...edit('home.sections.packages', 'section')}>
      <div className="wrap">
        <div className="max-w-2xl"><p className="eyebrow">Ways to work with us</p><h2 id="pkg-h" className="h2 mt-3">Pick the level of help you need</h2><p className="lead mt-3">Buy plants alone, add the structure, or hand us the whole orchard. Rates are shared on WhatsApp.</p></div>
        <ul className="mt-9 grid gap-4 md:grid-cols-3 md:gap-6" role="list">
          {c.packages.map((p, i) => (
            <li key={p.id} data-reveal style={{ ['--reveal-delay' as string]: `${i * 70}ms` }} className={`card flex flex-col p-6 ${p.featured ? 'border-2 border-primary' : 'border border-line'}`} {...edit(`packages.${i}`, 'product')}>
              <span className={`chip w-fit ${p.featured ? '!bg-primary !text-paper' : ''}`}>{p.tag}</span>
              <h3 className="mt-4 font-display text-xl">{p.title}</h3><p className="mt-2 text-ink-soft">{p.summary}</p>
              <ul className="mt-4 grid gap-2 text-[15px]" role="list">{p.points.map((pt) => <li key={pt} className="flex items-start gap-3"><span aria-hidden className="mt-1 grid size-5 shrink-0 place-items-center rounded-full bg-primary-soft text-[11px] text-primary">✓</span>{pt}</li>)}</ul>
              <a href={whatsappUrl(c.site, `Hello ${c.site.shortName}, I am interested in the "${p.title}" option.`)} target="_blank" rel="noopener" data-track="whatsapp_package" className={`mt-auto inline-flex min-h-12 items-center justify-center rounded-full px-6 font-semibold ${p.featured ? 'bg-primary text-paper hover:bg-primary-deep' : 'border-[1.5px] border-primary/70 text-primary hover:bg-primary hover:text-paper'}`}><WhatsAppIcon /> Ask about this</a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Mosaic({ c }: P) {
  const edit = useEdit(); const m = c.home.mosaic;
  return (
    <section className="section bg-cream" aria-labelledby="mosaic-h" {...edit('home.sections.mosaic', 'section')}>
      <div className="wrap">
        <div className="max-w-2xl"><p className="eyebrow">In the field</p><h2 id="mosaic-h" className="h2 mt-3" {...edit('home.mosaic.title')}>{m.title}</h2><p className="lead mt-3" {...edit('home.mosaic.lead')}>{m.lead}</p></div>
        <ul className="mt-9 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5" role="list">
          {m.items.map((it, i) => (
            <li key={it.label} className="relative overflow-hidden rounded-[var(--radius-card)] bg-primary-soft" data-reveal {...edit(`home.mosaic.items.${i}`, 'product')}>
              <a href={it.href} className="group block aspect-[4/3]">
                <Picture image={it.image} sizes="(max-width: 860px) 46vw, 380px" className="size-full object-cover transition-transform duration-[var(--duration-slow)] ease-[var(--ease-out-soft)] group-hover:scale-[1.04]" />
                <span className="absolute left-2.5 bottom-2.5 chip">{it.label}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function VisitText({ c }: P) {
  const s = c.site;
  return (
    <div>
      <p className="eyebrow">Visit the nursery</p>
      <h2 className="h2 mt-3">Find us in Sopore</h2>
      <address className="mt-5 not-italic text-lg text-ink-soft">{addressLine(s)}</address>
      <p className="mt-2 text-ink-soft">{s.hours}</p>
      <ul className="mt-5 grid gap-1" role="list">
        {s.phones.map((p) => (<li key={p}><a href={telHref(p)} className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline" data-track="call">{p}</a></li>))}
      </ul>
      <div className="mt-5 flex flex-wrap gap-3">
        <a href={mapsDirections(s)} target="_blank" rel="noopener" className={`${btn} bg-primary text-paper hover:bg-primary-deep`} data-track="directions">Get directions</a>
        <a href={whatsappUrl(s, `Hello ${s.shortName}, I would like to visit the nursery. Please share the exact location.`)} target="_blank" rel="noopener" className={`${btn} border-[1.5px] border-primary/70 text-primary hover:bg-primary hover:text-paper`} data-track="whatsapp_visit"><WhatsAppIcon /> WhatsApp</a>
      </div>
    </div>
  );
}

export function Social({ c }: P) {
  const edit = useEdit(); const s = c.site.social;
  const links = [s.facebook && { href: s.facebook, label: 'Facebook', note: 'Plant availability & rates' }, s.youtube && { href: s.youtube, label: 'YouTube', note: 'Pruning tutorials' }, s.instagram && { href: s.instagram, label: 'Instagram', note: 'Nursery moments' }].filter(Boolean) as { href: string; label: string; note: string }[];
  return (
    <section className="section bg-paper" aria-labelledby="social-h" {...edit('home.sections.social', 'section')}>
      <div className="wrap">
        <p className="eyebrow">Follow along</p><h2 id="social-h" className="h2 mt-3">See what’s growing</h2>
        <ul className="mt-8 grid gap-4 md:grid-cols-3" role="list">
          {links.map((l) => (
            <li key={l.label}><a href={l.href} target="_blank" rel="noopener" data-track={`social_${l.label.toLowerCase()}`} className="card group flex min-h-24 items-center justify-between p-6 transition-transform duration-[var(--duration-base)] hover:-translate-y-0.5">
              <span><span className="block font-display text-xl">{l.label}</span><span className="text-sm text-ink-soft">{l.note}</span></span>
              <span aria-hidden className="grid size-11 place-items-center rounded-full bg-primary text-paper transition-transform group-hover:translate-x-1">→</span>
            </a></li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Cta({ c }: P) {
  const edit = useEdit(); const h = c.home.cta;
  return (
    <section className="bg-primary text-paper" aria-labelledby="cta-h" {...edit('home.sections.cta', 'section')}>
      <div className="wrap flex flex-col items-start justify-between gap-8 py-14 md:flex-row md:items-center md:py-20">
        <div className="max-w-2xl">
          <h2 id="cta-h" className="h2" {...edit('home.cta.title')}>{h.title}</h2>
          <p className="mt-4 text-lg text-paper/80" {...edit('home.cta.lead')}>{h.lead}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <a href={whatsappUrl(c.site, `Hello ${c.site.shortName}, I would like to plan an orchard.`)} target="_blank" rel="noopener" data-track="whatsapp_cta" className={`${btn} bg-paper text-primary hover:bg-cream`}><WhatsAppIcon /> Chat on WhatsApp</a>
          <a href={telHref(c.site.phones[0]!)} data-track="call" className={`${btn} border-[1.5px] border-paper/60 text-paper hover:bg-paper/10`}>Call {c.site.phones[0]}</a>
        </div>
      </div>
    </section>
  );
}
