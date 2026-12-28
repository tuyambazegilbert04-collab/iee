import type { HTMLAttributes } from 'react'
import type { CardImageSpec, HeadingLevel } from '../../types/design-system'
import { CategoryLabel } from './CategoryLabel'
import { ImageFrame } from './ImageFrame'
import { SmartLink } from './SmartLink'
import { cx } from './cx'

export interface EditorialCardProps
  extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  readonly category: string
  readonly title: string
  readonly href?: string
  readonly external?: boolean
  readonly excerpt?: string
  readonly meta?: string
  readonly image: CardImageSpec
  readonly featured?: boolean
  readonly headingLevel?: HeadingLevel
}

export function EditorialCard({
  category,
  title,
  href,
  external = false,
  excerpt,
  meta,
  image,
  featured = false,
  headingLevel: HeadingTag = 'h3',
  className,
  ...rest
}: EditorialCardProps) {
  return (
    <article
      data-surface="cream"
      className={cx(
        'ds-editorial-card',
        featured && 'ds-editorial-card--featured',
        className,
      )}
      {...rest}
    >
      <ImageFrame
        {...image}
        ratio="16/9"
        flush
      />
      <div className="ds-editorial-card__body">
        <div>
          <CategoryLabel tone="black">{category}</CategoryLabel>
        </div>
        <HeadingTag className="ds-editorial-card__title">
          {href ? (
            <SmartLink
              href={href}
              target={external ? '_blank' : undefined}
              rel={external ? 'noopener noreferrer' : undefined}
              className="ds-editorial-card__link"
            >
              {title}
              {external && (
                <span className="sr-only"> (opens in a new tab)</span>
              )}
            </SmartLink>
          ) : (
            title
          )}
        </HeadingTag>
        {excerpt && <p className="ds-editorial-card__excerpt">{excerpt}</p>}
        {meta && <div className="ds-editorial-card__meta">{meta}</div>}
      </div>
    </article>
  )
}
