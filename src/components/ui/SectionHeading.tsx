import type { HTMLAttributes, ReactNode } from 'react'
import type {
  HeadingLevel,
  SectionHeadingAlign,
} from '../../types/design-system'
import { CategoryLabel } from './CategoryLabel'
import { cx } from './cx'

export interface SectionHeadingProps
  extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  readonly title: string
  readonly subtitle?: string
  readonly kicker?: string
  readonly level?: HeadingLevel
  readonly align?: SectionHeadingAlign
  readonly headingId?: string
  readonly inverse?: boolean
  readonly action?: ReactNode
}

export function SectionHeading({
  title,
  subtitle,
  kicker,
  level = 'h2',
  align = 'centered',
  headingId,
  inverse = false,
  action,
  className,
  ...rest
}: SectionHeadingProps) {
  const HeadingTag = level

  return (
    <header
      className={cx(
        align === 'centered'
          ? 'ds-section-heading--centered'
          : 'ds-section-heading--split',
        inverse && 'ds-section-heading--inverse',
        className,
      )}
      {...rest}
    >
      <div className="ds-section-heading__copy">
        {kicker && (
          <div>
            <CategoryLabel tone={inverse ? 'gold' : 'auto'}>
              {kicker}
            </CategoryLabel>
          </div>
        )}
        <HeadingTag
          id={headingId}
          className={cx(
            'ds-section-heading__title',
            level === 'h1' && 'ds-section-heading__title--h1',
            level === 'h3' && 'ds-section-heading__title--h3',
          )}
        >
          {title}
        </HeadingTag>
        {subtitle && <p className="ds-section-heading__subtitle">{subtitle}</p>}
        {align === 'centered' && action && (
          <div className="ds-section-heading__centered-action">{action}</div>
        )}
      </div>
      {align === 'split' && action && <div>{action}</div>}
    </header>
  )
}
