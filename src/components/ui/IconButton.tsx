import type { ButtonHTMLAttributes, ReactNode } from 'react'
import type { IconButtonTone } from '../../types/design-system'
import { cx } from './cx'

export interface IconButtonProps
  extends Omit<
    ButtonHTMLAttributes<HTMLButtonElement>,
    'aria-label' | 'aria-expanded' | 'aria-pressed' | 'aria-controls'
  > {
  readonly ariaLabel: string
  readonly tone?: IconButtonTone
  readonly expanded?: boolean
  readonly pressed?: boolean
  readonly controlsId?: string
  readonly children: ReactNode
}

export function IconButton({
  ariaLabel,
  tone = 'default',
  expanded,
  pressed,
  controlsId,
  type = 'button',
  className,
  children,
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={ariaLabel}
      aria-expanded={expanded}
      aria-pressed={pressed}
      aria-controls={controlsId}
      className={cx(
        'ds-icon-btn',
        tone === 'inverse' && 'ds-icon-btn--inverse',
        tone === 'overlay' && 'ds-icon-btn--overlay',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}
