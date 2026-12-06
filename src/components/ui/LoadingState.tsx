import type { HTMLAttributes } from 'react'
import { cx } from './cx'

export interface LoadingStateProps extends HTMLAttributes<HTMLDivElement> {
  readonly variant?: 'cards' | 'panel' | 'inline'
  readonly count?: number
  readonly label?: string
}

export function LoadingState({
  variant = 'cards',
  count = 3,
  label = 'Loading content...',
  className,
  ...rest
}: LoadingStateProps) {
  if (variant === 'inline') {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        className={cx('ds-loading-inline', className)}
        {...rest}
      >
        <span aria-hidden="true" className="ds-loading-dot" />
        <span>{label}</span>
      </div>
    )
  }

  if (variant === 'panel') {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        className={cx('ds-loading-card', className)}
        {...rest}
      >
        <span className="sr-only">{label}</span>
        <div className="ds-loading-card__body" aria-hidden="true">
          <div className="ds-loading-block" style={{ height: '0.75rem', width: '28%' }} />
          <div className="ds-loading-block" style={{ height: '1.5rem', width: '68%' }} />
          <div className="ds-loading-block" style={{ height: '1rem', width: '92%' }} />
          <div className="ds-loading-block" style={{ height: '1rem', width: '76%' }} />
        </div>
      </div>
    )
  }

  const placeholders = Array.from({ length: Math.max(1, count) }, (_, idx) => idx)

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={cx('ds-grid-3', className)}
      {...rest}
    >
      <span className="sr-only">{label}</span>
      {placeholders.map((item) => (
        <div key={item} aria-hidden="true" className="ds-loading-card">
          <div className="ds-loading-block ds-loading-card__media" />
          <div className="ds-loading-card__body">
            <div className="ds-loading-block" style={{ height: '0.75rem', width: '38%' }} />
            <div className="ds-loading-block" style={{ height: '1.25rem', width: '88%' }} />
            <div className="ds-loading-block" style={{ height: '0.875rem', width: '54%' }} />
          </div>
        </div>
      ))}
    </div>
  )
}
