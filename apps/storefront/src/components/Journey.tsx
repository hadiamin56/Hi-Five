import type { Content } from '@hifive/contracts';
import useEmblaCarousel from 'embla-carousel-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Picture } from './Picture';
import { useEdit } from './preview';

const DELAY = 6500;
const TOUCH_RESUME = 4000;

/**
 * Stepper carousel. Autoplay pauses on hover, focus-within, drag/touch (resumes TOUCH_RESUME ms
 * after release), when off-screen or tab hidden, and is disabled for prefers-reduced-motion.
 * Progress is driven by rAF straight to a transform (no React re-render per frame).
 */
export default function Journey({ c }: { c: Content }) {
  const edit = useEdit();
  const steps = c.home.journey;
  const [emblaRef, embla] = useEmblaCarousel({ loop: true, align: 'start', duration: 28 });
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [reduced, setReduced] = useState(true);
  const root = useRef<HTMLElement>(null);
  const bars = useRef<(HTMLSpanElement | null)[]>([]);
  const holds = useRef({ hover: false, focus: false, touch: false, hidden: false, offscreen: false });
  const elapsed = useRef(0);
  const touchTimer = useRef<number>(0);

  useEffect(() => { setReduced(matchMedia('(prefers-reduced-motion: reduce)').matches); }, []);
  useEffect(() => {
    if (!embla) return;
    const sync = () => { setIndex(embla.selectedScrollSnap()); elapsed.current = 0; };
    embla.on('select', sync);
    const down = () => { holds.current.touch = true; window.clearTimeout(touchTimer.current); };
    const up = () => { window.clearTimeout(touchTimer.current); touchTimer.current = window.setTimeout(() => { holds.current.touch = false; }, TOUCH_RESUME); };
    embla.on('pointerDown', down); embla.on('pointerUp', up);
    return () => { embla.off('select', sync); embla.off('pointerDown', down); embla.off('pointerUp', up); window.clearTimeout(touchTimer.current); };
  }, [embla]);

  useEffect(() => {
    const el = root.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => { holds.current.offscreen = !e?.isIntersecting; }, { threshold: 0.35 });
    io.observe(el);
    const vis = () => { holds.current.hidden = document.hidden; };
    document.addEventListener('visibilitychange', vis);
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', vis); };
  }, []);

  const paused = () => { const h = holds.current; return h.hover || h.focus || h.touch || h.hidden || h.offscreen; };

  useEffect(() => {
    if (!embla || !playing || reduced) return;
    let raf = 0; let last = performance.now();
    const tick = (now: number) => {
      const dt = now - last; last = now;
      if (!paused()) {
        elapsed.current += dt;
        if (elapsed.current >= DELAY) { elapsed.current = 0; embla.scrollNext(); }
      }
      const b = bars.current[embla.selectedScrollSnap()];
      if (b) b.style.transform = `scaleX(${Math.min(1, elapsed.current / DELAY)})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [embla, playing, reduced]);

  const go = useCallback((i: number) => { embla?.scrollTo(i); elapsed.current = 0; }, [embla]);
  const autoplaying = playing && !reduced;

  return (
    <section ref={root} className="section leaf-bg" aria-roledescription="carousel" aria-label="How we build your orchard" {...edit('home.sections.journey', 'section')}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') holds.current.hover = true; }} onPointerLeave={() => { holds.current.hover = false; }}
      onFocus={() => { holds.current.focus = true; }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) holds.current.focus = false; }}>
      <div className="wrap">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div><p className="eyebrow">Our process</p><h2 className="h2 mt-3">From bare land to bearing block</h2></div>
          {!reduced && (
            <button type="button" onClick={() => setPlaying((p) => !p)} aria-pressed={!playing} className="inline-flex min-h-11 items-center gap-2 rounded-full border-[1.5px] border-line px-4 text-sm font-semibold text-ink-soft hover:border-primary hover:text-primary">
              <span aria-hidden>{playing ? '❚❚' : '▶'}</span>{playing ? 'Pause autoplay' : 'Play autoplay'}
            </button>
          )}
        </div>

        <ol className="no-scrollbar mt-8 flex gap-3 overflow-x-auto md:grid md:grid-flow-col md:auto-cols-fr md:gap-5" aria-label="Steps">
          {steps.map((s, i) => (
            <li key={i} className="min-w-[44vw] flex-none md:min-w-0">
              <button type="button" onClick={() => go(i)} aria-current={i === index ? 'step' : undefined}
                className="group w-full min-h-11 py-2 text-left">
                <span className="relative block h-[3px] overflow-hidden rounded-full bg-line">
                  <span ref={(el) => { bars.current[i] = el; }} className="absolute inset-0 origin-left bg-accent" style={{ transform: `scaleX(${i < index || (!autoplaying && i === index) ? 1 : 0})`, transition: i === index ? 'none' : 'transform 300ms var(--ease-out-soft)' }} />
                </span>
                <span className={`mt-3 flex items-baseline gap-2 text-sm font-semibold transition-colors ${i === index ? 'text-primary' : 'text-ink-soft group-hover:text-primary'}`}>
                  <span className="font-display text-base text-accent">0{i + 1}</span>{s.title}
                </span>
              </button>
            </li>
          ))}
        </ol>

        <div className="mt-6 overflow-hidden" ref={emblaRef} aria-live={autoplaying ? 'off' : 'polite'}>
          <div className="flex touch-pan-y">
            {steps.map((s, i) => (
              <div key={i} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${steps.length}`} className="min-w-0 flex-[0_0_100%] pr-4 md:pr-8">
                <div className="grid items-center gap-6 md:grid-cols-12 md:gap-10">
                  <div className="photo aspect-[16/10] md:col-span-7" {...edit(`home.journey.${i}.image`, 'image')}>
                    <Picture image={s.image} sizes="(max-width: 860px) 92vw, 56vw" maxWidth={1200} />
                    <span className="chip">Step {i + 1}</span>
                  </div>
                  <div className="md:col-span-5">
                    <h3 className="text-3xl md:text-4xl" {...edit(`home.journey.${i}.title`)}>{s.title}</h3>
                    <p className="lead mt-4" {...edit(`home.journey.${i}.body`)}>{s.body}</p>
                    <div className="mt-6 flex gap-2">
                      <button type="button" onClick={() => embla?.scrollPrev()} aria-label="Previous step" className="grid size-11 place-items-center rounded-full border-[1.5px] border-primary/60 text-primary hover:bg-primary hover:text-paper">←</button>
                      <button type="button" onClick={() => embla?.scrollNext()} aria-label="Next step" className="grid size-11 place-items-center rounded-full border-[1.5px] border-primary/60 text-primary hover:bg-primary hover:text-paper">→</button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
