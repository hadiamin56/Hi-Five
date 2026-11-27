/** The client's emblem (transparent cut-out of the supplied logo). */
export const Mark = ({ size = 28 }: { size?: number; light?: boolean }) => <img src="/admin/emblem.webp" alt="" width={Math.round((size * 204) / 255)} height={size} decoding="async" />;
