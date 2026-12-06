import type { AnchorHTMLAttributes } from 'react'
import { cx } from './cx'

export interface SkipLinkProps
  extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  readonly targetId?: string
  readonly label?: string
}

export function SkipLink({
  targetId = 'main-content',
  label = 'Skip to main content',
  className,
  ...rest
}: SkipLinkProps) {
  return (
    <a
      href={`#${targetId}`}
      className={cx('ds-skip-link', className)}
      {...rest}
    >
      {label}
    </a>
  )
}
