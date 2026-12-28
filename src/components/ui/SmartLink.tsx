import type { AnchorHTMLAttributes, ReactNode } from 'react'
import { Link, useInRouterContext } from 'react-router'

export interface SmartLinkProps
  extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  readonly href?: string
  readonly children: ReactNode
}

export function SmartLink({
  href,
  target,
  rel,
  children,
  ...rest
}: SmartLinkProps) {
  const inRouter = useInRouterContext()
  const isInternalRoute =
    inRouter &&
    typeof href === 'string' &&
    href.startsWith('/') &&
    !href.startsWith('//') &&
    target !== '_blank'

  if (isInternalRoute) {
    return (
      <Link to={href} target={target} rel={rel} {...rest}>
        {children}
      </Link>
    )
  }

  return (
    <a href={href} target={target} rel={rel} {...rest}>
      {children}
    </a>
  )
}
