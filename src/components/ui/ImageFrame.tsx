import type { HTMLAttributes } from 'react'
import type { ImageRatio } from '../../types/design-system'
import { cx } from './cx'

export interface ImageFrameProps extends HTMLAttributes<HTMLElement> {
  readonly src: string
  readonly alt: string
  readonly width: number
  readonly height: number
  readonly ratio?: ImageRatio
  readonly focalPoint?: string
  readonly priority?: boolean
  readonly flush?: boolean
  readonly caption?: string
}

export function ImageFrame({
  src,
  alt,
  width,
  height,
  ratio = '16/9',
  focalPoint,
  priority = false,
  flush = false,
  caption,
  className,
  ...rest
}: ImageFrameProps) {
  return (
    <figure
      className={cx(
        'ds-image-frame',
        ratio === '16/9' && 'ds-image-frame--16-9',
        ratio === '16/10' && 'ds-image-frame--16-10',
        ratio === '4/3' && 'ds-image-frame--4-3',
        ratio === 'portrait' && 'ds-image-frame--portrait',
        ratio === 'square' && 'ds-image-frame--square',
        flush && 'ds-image-frame--flush',
        className,
      )}
      {...rest}
    >
      <div className="ds-image-frame__viewport">
        <img
          src={src}
          alt={alt}
          width={width}
          height={height}
          loading={priority ? 'eager' : 'lazy'}
          decoding={priority ? 'sync' : 'async'}
          fetchPriority={priority ? 'high' : undefined}
          style={focalPoint ? { objectPosition: focalPoint } : undefined}
          className="ds-image-frame__img"
        />
      </div>
      {caption && (
        <figcaption className="ds-image-frame__caption">{caption}</figcaption>
      )}
    </figure>
  )
}
