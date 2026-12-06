import type { HTMLAttributes, ReactNode } from 'react'
import { Button } from './Button'
import { cx } from './cx'

export interface ErrorStateProps extends HTMLAttributes<HTMLDivElement> {
  readonly title?: string
  readonly message: string
  readonly retryLabel?: string
  readonly onRetry?: () => void
  readonly secondaryAction?: ReactNode
}

export function ErrorState({
  title = 'Unable to load section content',
  message,
  retryLabel = 'Try Again',
  onRetry,
  secondaryAction,
  className,
  ...rest
}: ErrorStateProps) {
  return (
    <div
      data-surface="white"
      className={cx('ds-error-state', className)}
      {...rest}
    >
      <div role="alert" className="ds-error-state__announcement">
        <div className="ds-error-state__header">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <h3 className="ds-error-state__title">{title}</h3>
        </div>
        <p className="ds-error-state__message">{message}</p>
      </div>
      {(onRetry ?? secondaryAction) && (
        <div className="ds-error-state__actions">
          {onRetry && (
            <Button variant="pill-outline" size="compact" onClick={onRetry}>
              {retryLabel}
            </Button>
          )}
          {secondaryAction}
        </div>
      )}
    </div>
  )
}
