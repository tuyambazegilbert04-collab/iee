import type { HTMLAttributes, ReactNode } from 'react'
import type { ContentPanelVariant } from '../../types/design-system'
import { cx } from './cx'

export interface ContentPanelProps extends HTMLAttributes<HTMLDivElement> {
  readonly variant?: ContentPanelVariant
  readonly topSlot?: ReactNode
  readonly children: ReactNode
}

export function ContentPanel({
  variant = 'navy',
  topSlot,
  className,
  children,
  ...rest
}: ContentPanelProps) {
  if (variant === 'hero-split') {
    return (
      <div className={cx('ds-hero-split', className)} {...rest}>
        {topSlot && (
          <div data-surface="dark" className="ds-hero-split__top dark-surface">
            {topSlot}
          </div>
        )}
        <div className="ds-hero-split__bottom">{children}</div>
      </div>
    )
  }

  return (
    <div
      data-surface={variant === 'navy' ? 'dark' : undefined}
      className={cx(
        'ds-content-panel',
        variant === 'navy' && 'ds-content-panel--navy dark-surface',
        variant === 'muted' && 'ds-content-panel--muted',
        variant === 'bordered' && 'ds-content-panel--bordered',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  )
}
