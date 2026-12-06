import type { HTMLAttributes } from 'react'
import type { CardImageSpec, HeadingLevel } from '../../types/design-system'
import { CategoryLabel } from './CategoryLabel'
import { cx } from './cx'

export interface FeatureCardProps
  extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  readonly category: string
  readonly title: string
  readonly href?: string
  readonly external?: boolean
  readonly meta?: string
  readonly image: CardImageSpec
  readonly headingLevel?: HeadingLevel
}

export function FeatureCard({
  category,
  title,
  href,
  external = false,
  meta,
  image,
  headingLevel: HeadingTag = 'h3',
  className,
  ...rest
}: FeatureCardProps) {
  return (
    <article
      data-surface="dark"
      className={cx('ds-feature-card dark-surface', className)}
      {...rest}
    >
      <div className="ds-feature-card__media">
        <img
          src={image.src}
          alt={image.alt}
          width={image.width}
          height={image.height}
          loading={image.priority ? 'eager' : 'lazy'}
          decoding={image.priority ? 'sync' : 'async'}
          fetchPriority={image.priority ? 'high' : undefined}
          style={
            image.focalPoint ? { objectPosition: image.focalPoint } : undefined
          }
        />
      </div>
      <div className="ds-feature-card__panel">
        <div>
          <CategoryLabel tone="gold">{category}</CategoryLabel>
        </div>
        <HeadingTag className="ds-feature-card__title">
          {href ? (
            <a
              href={href}
              target={external ? '_blank' : undefined}
              rel={external ? 'noopener noreferrer' : undefined}
              className="ds-feature-card__link"
            >
              {title}
              {external && (
                <span className="sr-only"> (opens in a new tab)</span>
              )}
            </a>
          ) : (
            title
          )}
        </HeadingTag>
        {meta && <div className="ds-feature-card__meta">{meta}</div>}
      </div>
    </article>
  )
}
