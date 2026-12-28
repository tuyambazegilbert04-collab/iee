import type { HTMLAttributes, ReactNode } from 'react'
import { cx } from './cx'

export interface EmptyStateProps extends HTMLAttributes<HTMLDivElement> {
  readonly title: string
  readonly description: string
  readonly icon?: ReactNode
  readonly action?: ReactNode
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  className,
  ...rest
}: EmptyStateProps) {
  return (
    <div
      data-surface="muted"
      className={cx('ds-empty-state', className)}
      {...rest}
    >
      {icon && (
        <div aria-hidden="true" className="ds-empty-state__icon">
          {icon}
        </div>
      )}
      <div role="status" className="ds-empty-state__message">
        <h3 className="ds-empty-state__title">{title}</h3>
        <p className="ds-empty-state__desc">{description}</p>
      </div>
      {action && <div className="ds-empty-state__action">{action}</div>}
    </div>
  )
}
