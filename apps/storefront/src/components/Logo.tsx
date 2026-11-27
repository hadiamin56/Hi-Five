/** The client's emblem (transparent cut-out of the supplied logo). Fixed intrinsic size avoids layout shift. */
export function Emblem({ height = 40, className = '' }: { height?: number; className?: string }) {
  const w = Math.round((height * 204) / 255);
  return <img src="/brand/emblem.webp" alt="" width={w} height={height} className={className} decoding="async" />;
}
