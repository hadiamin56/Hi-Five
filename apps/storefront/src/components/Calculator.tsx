import type { Content } from '@hifive/contracts';
import { whatsappUrl } from '@hifive/contracts';
import { useId, useMemo, useState } from 'react';
import { track } from '../lib/track';

/** Square metres per unit. 1 kanal = 5445 sq ft (J&K), 1 marla = 1/20 kanal. */
const UNITS = { kanal: 505.857, marla: 25.293, acre: 4046.856, hectare: 10000 } as const;
type Unit = keyof typeof UNITS;
const PRESETS = [{ label: 'Wide rows', row: 4, plant: 2 }, { label: 'High density (example)', row: 3, plant: 1 }, { label: 'Ultra-high density (example)', row: 1.5, plant: 0.75 }];
const num = (s: string) => { const n = parseFloat(s); return Number.isFinite(n) && n > 0 ? n : 0; };

export default function Calculator({ site }: { site: Content['site'] }) {
  const id = useId();
  const [area, setArea] = useState('10'); const [unit, setUnit] = useState<Unit>('kanal'); const [row, setRow] = useState('3'); const [plant, setPlant] = useState('1'); const [usable, setUsable] = useState('90');
  const r = useMemo(() => {
    const m2 = num(area) * UNITS[unit]; const spacing = num(row) * num(plant); const eff = Math.min(100, num(usable)) / 100;
    if (!m2 || !spacing || !eff) return null;
    const plants = Math.floor((m2 * eff) / spacing);
    return { plants, spare: Math.ceil(plants * 0.05), perAcre: Math.round((UNITS.acre * eff) / spacing), m2 };
  }, [area, unit, row, plant, usable]);
  const fmt = (n: number) => n.toLocaleString('en-IN');
  const msg = r ? `Hello ${site.shortName}, I am planning a block of ${area} ${unit} at ${row} m × ${plant} m spacing (about ${fmt(r.plants)} plants). Please share availability and rates.` : '';
  const field = 'mt-1.5 min-h-12 w-full rounded-2xl border-[1.5px] border-line bg-paper px-4 text-base focus:border-primary focus:outline-none';
  return (
    <div className="grid gap-6 md:grid-cols-12">
      <form className="card grid gap-5 p-5 md:col-span-7 md:p-7" onSubmit={(e) => e.preventDefault()} aria-label="Calculator inputs">
        <div className="grid grid-cols-[1fr_auto] gap-3">
          <label className="block text-sm font-semibold" htmlFor={`${id}-a`}>Land area<input id={`${id}-a`} className={field} inputMode="decimal" value={area} onChange={(e) => setArea(e.target.value)} /></label>
          <label className="block text-sm font-semibold" htmlFor={`${id}-u`}>Unit<select id={`${id}-u`} className={field} value={unit} onChange={(e) => setUnit(e.target.value as Unit)}>{Object.keys(UNITS).map((u) => <option key={u}>{u}</option>)}</select></label>
        </div>
        <fieldset><legend className="text-sm font-semibold">Spacing</legend>
          <div className="mt-2 flex flex-wrap gap-2">{PRESETS.map((p) => <button type="button" key={p.label} onClick={() => { setRow(String(p.row)); setPlant(String(p.plant)); }} aria-pressed={num(row) === p.row && num(plant) === p.plant} className={`min-h-11 rounded-full border-[1.5px] px-4 text-sm font-semibold ${num(row) === p.row && num(plant) === p.plant ? 'border-primary bg-primary text-paper' : 'border-line text-ink-soft hover:border-primary'}`}>{p.label}: {p.row} × {p.plant} m</button>)}</div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <label className="block text-sm font-semibold" htmlFor={`${id}-r`}>Row to row (m)<input id={`${id}-r`} className={field} inputMode="decimal" value={row} onChange={(e) => setRow(e.target.value)} /></label>
            <label className="block text-sm font-semibold" htmlFor={`${id}-p`}>Plant to plant (m)<input id={`${id}-p`} className={field} inputMode="decimal" value={plant} onChange={(e) => setPlant(e.target.value)} /></label>
          </div></fieldset>
        <label className="block text-sm font-semibold" htmlFor={`${id}-s`}>Plantable share of the land (%)<input id={`${id}-s`} className={field} inputMode="numeric" value={usable} onChange={(e) => setUsable(e.target.value)} aria-describedby={`${id}-sh`} /><span id={`${id}-sh`} className="mt-1 block text-xs font-normal text-ink-soft">Allow for paths, headlands and boundaries. 90% is a reasonable start.</span></label>
      </form>
      <div className="md:col-span-5">
        <div className="card sticky top-24 p-5 md:p-7" role="status" aria-live="polite" aria-label="Estimate">
          {r ? (<>
            <p className="eyebrow">Estimate</p>
            <p className="mt-2 font-display text-3xl text-primary">{fmt(r.plants)}</p><p className="text-ink-soft">plants for {area} {unit}</p>
            <dl className="mt-5 grid gap-2 border-t border-line pt-4 text-sm"><div className="flex justify-between"><dt className="text-ink-soft">Spare for replacement (5%)</dt><dd className="font-semibold">+{fmt(r.spare)}</dd></div><div className="flex justify-between"><dt className="text-ink-soft">Density per acre</dt><dd className="font-semibold">≈ {fmt(r.perAcre)}</dd></div><div className="flex justify-between"><dt className="text-ink-soft">Area</dt><dd className="font-semibold">{fmt(Math.round(r.m2))} m²</dd></div></dl>
            <a href={whatsappUrl(site, msg)} target="_blank" rel="noopener" data-track="whatsapp_calculator" onClick={() => track('calculator_quote')} className="mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-primary px-6 font-semibold text-paper hover:bg-primary-deep">Get a quote on WhatsApp</a>
          </>) : <p className="text-ink-soft">Enter an area and spacing above to see an estimate.</p>}
        </div>
      </div>
    </div>
  );
}
