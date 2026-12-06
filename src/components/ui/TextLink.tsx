import type { AnchorHTMLAttributes, ReactNode } from 'react'
import type { TextLinkVariant } from '../../types/design-system'
import { cx } from './cx'

export interface TextLinkProps
  extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'children'> {
  readonly href: string
  readonly variant?: TextLinkVariant
  readonly external?: boolean
  readonly children: ReactNode
}

export function TextLink({
  href,
  variant = 'chevron',
  external = false,
  className,
  target,
  rel,
  children,
  ...rest
}: TextLinkProps) {
  const showChevron = variant !== 'inline'

  return (
    <a
      href={href}
      target={external ? '_blank' : target}
      rel={external ? 'noopener noreferrer' : rel}
      className={cx(
        'ds-text-link',
        variant === 'chevron-secondary' && 'ds-text-link--chevron-secondary',
        variant === 'chevron-inverse' && 'ds-text-link--chevron-inverse',
        variant === 'inline' && 'ds-text-link--inline',
        className,
      )}
      {...rest}
    >
      {showChevron && (
        <span className="ds-text-link__glyph" aria-hidden="true">
          &rsaquo;
        </span>
      )}
      <span>{children}</span>
      {external && <span className="sr-only"> (opens in a new tab)</span>}
      {external && (
        <span className="ds-text-link__glyph" aria-hidden="true">
          &#8599;
        </span>
      )}
    </a>
  )
}
