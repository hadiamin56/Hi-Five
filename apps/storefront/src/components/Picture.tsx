import type { ImageRef } from '@hifive/contracts';
import { srcset, variantPath, widthsFor } from '@hifive/image-pipeline';

interface Props { image: ImageRef; sizes: string; priority?: boolean; className?: string }

/**
 * WebP + JPEG fallback. The srcset is built from the photo's NATIVE width, so we only ever reference variants
 * that exist and never upscale. Intrinsic width/height reserve space (no layout shift); only the LCP image is eager.
 */
export function Picture({ image, sizes, priority = false, className }: Props) {
  const fallback = widthsFor(image.width).filter((w) => w <= 800).at(-1) ?? image.width;
  return (
    <picture>
      <source type="image/webp" srcSet={srcset(image.id, 'webp', image.width)} sizes={sizes} />
      <img
        src={variantPath(image.id, fallback, 'jpg')} srcSet={srcset(image.id, 'jpg', image.width)} sizes={sizes}
        width={image.width} height={image.height} alt={image.alt} className={className}
        loading={priority ? 'eager' : 'lazy'} decoding={priority ? 'sync' : 'async'} {...(priority ? { fetchPriority: 'high' as const } : {})}
      />
    </picture>
  );
}
