import { useEffect, useRef, useState } from 'react';

/** Leaflet is dynamically imported only when this island becomes visible. */
export default function MapView({ lat, lng, label }: { lat: number; lng: number; label: string }) {
  const el = useRef<HTMLDivElement>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let map: import('leaflet').Map | undefined; let dead = false;
    (async () => {
      try {
        const [{ default: L }] = await Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')]);
        if (dead || !el.current) return;
        map = L.map(el.current, { scrollWheelZoom: false, zoomControl: true }).setView([lat, lng], 14);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
        const icon = L.divIcon({ className: '', iconSize: [34, 42], iconAnchor: [17, 42], html: `<svg width="34" height="42" viewBox="0 0 34 42" aria-hidden="true"><path d="M17 41C17 41 2 27 2 16a15 15 0 0 1 30 0c0 11-15 25-15 25Z" fill="#B8322A" stroke="#fff" stroke-width="2"/><circle cx="17" cy="16" r="6" fill="#fff"/></svg>` });
        L.marker([lat, lng], { icon, title: label, alt: label, keyboard: true }).addTo(map).bindPopup(label);
      } catch { setErr(true); }
    })();
    return () => { dead = true; map?.remove(); };
  }, [lat, lng, label]);
  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[var(--radius-photo)] bg-primary-soft md:aspect-auto md:h-full md:min-h-[380px]" role="region" aria-label={`Map showing ${label}`}>
      <div ref={el} className="absolute inset-0" />
      {err && <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-ink-soft">Map unavailable offline. Use the directions button instead.</p>}
    </div>
  );
}
