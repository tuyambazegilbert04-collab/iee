import type { HTMLAttributes } from 'react'
import type { BreadcrumbItem } from '../../types/design-system'
import { cx } from './cx'

export interface BreadcrumbProps extends HTMLAttributes<HTMLElement> {
  readonly items: readonly BreadcrumbItem[]
  readonly inverse?: boolean
}

export function Breadcrumb({
  items,
  inverse = false,
  className,
  ...rest
}: BreadcrumbProps) {
  if (items.length === 0) return null

  return (
    <nav
      aria-label="Breadcrumb"
      className={cx(
        'ds-breadcrumb',
        inverse && 'ds-breadcrumb--inverse',
        className,
      )}
      {...rest}
    >
      <ol className="ds-breadcrumb__list">
        {items.map((item, index) => {
          const isLast = index === items.length - 1

          return (
            <li key={`${item.label}-${index}`} className="ds-breadcrumb__item">
              {!isLast && item.href ? (
                <a href={item.href} className="ds-breadcrumb__link">
                  {item.label}
                </a>
              ) : (
                <span
                  aria-current={isLast ? 'page' : undefined}
                  className="ds-breadcrumb__current"
                >
                  {item.label}
                </span>
              )}
              {!isLast && (
                <span aria-hidden="true" className="ds-breadcrumb__sep">
                  /
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
