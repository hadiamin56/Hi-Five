import type { ImageRef } from '@hifive/contracts';
import { srcset, variantPath } from '@hifive/image-pipeline';

interface Props {
  image: ImageRef; sizes: string; priority?: boolean; maxWidth?: number; className?: string;
  /** keep intrinsic ratio even when CSS crops (avoid CLS) */
}
/** WebP + JPEG fallback, srcset/sizes, explicit dimensions, lazy unless it is the LCP image. */
export function Picture({ image, sizes, priority = false, maxWidth = 1600, className }: Props) {
  return (
    <picture>
      <source type="image/webp" srcSet={srcset(image.id, 'webp', maxWidth)} sizes={sizes} />
      <img
        src={variantPath(image.id, Math.min(800, maxWidth), 'jpg')} srcSet={srcset(image.id, 'jpg', maxWidth)} sizes={sizes}
        width={image.width} height={image.height} alt={image.alt} className={className}
        loading={priority ? 'eager' : 'lazy'} decoding={priority ? 'sync' : 'async'} {...(priority ? { fetchPriority: 'high' as const } : {})}
      />
    </picture>
  );
}
