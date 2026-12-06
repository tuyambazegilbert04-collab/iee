import type { CSSProperties, ImgHTMLAttributes } from 'react'
import type { CardImageSpec } from '../../types/design-system'

export function getResponsiveImageAttrs(
  image: CardImageSpec,
): ImgHTMLAttributes<HTMLImageElement> {
  const isPriority = Boolean(image.priority)
  const style: CSSProperties | undefined = image.focalPoint
    ? { objectPosition: image.focalPoint }
    : undefined

  return {
    src: image.src,
    alt: image.alt,
    width: image.width,
    height: image.height,
    srcSet: image.srcSet,
    sizes: image.sizes,
    loading: isPriority ? 'eager' : 'lazy',
    decoding: isPriority ? 'sync' : 'async',
    fetchPriority: isPriority ? 'high' : undefined,
    style,
  }
}
