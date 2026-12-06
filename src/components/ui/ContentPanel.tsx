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
          <div data-surface="navy" className="ds-hero-split__top">
            {topSlot}
          </div>
        )}
        <div data-surface="white" className="ds-hero-split__bottom">
          {children}
        </div>
      </div>
    )
  }

  const surfaceAttr =
    variant === 'navy' ? 'navy' : variant === 'muted' ? 'muted' : 'white'

  return (
    <div
      data-surface={surfaceAttr}
      className={cx(
        'ds-content-panel',
        variant === 'bordered' && 'ds-content-panel--bordered',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  )
}
