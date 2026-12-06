import type { HTMLAttributes } from 'react'
import type { DividerVariant } from '../../types/design-system'
import { cx } from './cx'

export interface ArchitecturalDividerProps
  extends HTMLAttributes<HTMLDivElement> {
  readonly variant?: DividerVariant
}

export function ArchitecturalDivider({
  variant = 'vertical',
  className,
  ...rest
}: ArchitecturalDividerProps) {
  if (variant === 'horizontal') {
    return (
      <div
        aria-hidden="true"
        className={cx('ds-divider-horizontal', className)}
        {...rest}
      />
    )
  }

  if (variant === 'angled-left') {
    return (
      <div
        aria-hidden="true"
        className={cx('ds-divider-angled', className)}
        {...rest}
      >
        <svg viewBox="0 0 500 24" preserveAspectRatio="none" focusable="false">
          <polyline
            points="0,23 22,1 500,1"
            fill="none"
            stroke="var(--ieee-cyan)"
            strokeWidth="1.25"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
    )
  }

  return (
    <div
      aria-hidden="true"
      className={cx(
        'ds-divider-vertical',
        variant === 'vertical-overlap'
          ? 'ds-divider-vertical--overlap'
          : 'ds-divider-vertical--inset',
        className,
      )}
      {...rest}
    >
      <span className="ds-divider-vertical__line" />
    </div>
  )
}
