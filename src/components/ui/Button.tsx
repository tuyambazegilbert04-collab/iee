import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  ReactNode,
} from 'react'
import type { ButtonSize, ButtonVariant } from '../../types/design-system'
import { cx } from './cx'

interface SharedButtonProps {
  readonly variant?: ButtonVariant
  readonly size?: ButtonSize
  readonly iconLeft?: ReactNode
  readonly iconRight?: ReactNode
  readonly children: ReactNode
  readonly className?: string
}

export interface NativeButtonProps
  extends SharedButtonProps,
    Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'className'> {
  readonly href?: undefined
  readonly external?: never
}

export interface LinkButtonProps
  extends SharedButtonProps,
    Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'children' | 'className'> {
  readonly href: string
  readonly external?: boolean
}

export type ButtonProps = NativeButtonProps | LinkButtonProps

export function Button(props: ButtonProps) {
  const {
    variant = 'pill-outline',
    size = 'default',
    iconLeft,
    iconRight,
    children,
    className,
  } = props

  const classes = cx(
    'ds-btn',
    variant === 'pill-outline' && 'ds-btn--pill-outline',
    variant === 'pill-solid' && 'ds-btn--pill-solid',
    variant === 'pill-inverse' && 'ds-btn--pill-inverse',
    size === 'compact' && 'ds-btn--compact',
    className,
  )

  if (typeof props.href === 'string') {
    const {
      href,
      external = false,
      variant: _v,
      size: _s,
      iconLeft: _il,
      iconRight: _ir,
      children: _c,
      className: _cn,
      target,
      rel,
      ...anchorRest
    } = props

    return (
      <a
        href={href}
        target={external ? '_blank' : target}
        rel={external ? 'noopener noreferrer' : rel}
        className={classes}
        {...anchorRest}
      >
        {iconLeft && <span aria-hidden="true">{iconLeft}</span>}
        <span>{children}</span>
        {external && <span className="sr-only"> (opens in a new tab)</span>}
        {(iconRight ?? (external ? '↗' : null)) && (
          <span aria-hidden="true">{iconRight ?? '↗'}</span>
        )}
      </a>
    )
  }

  const {
    type = 'button',
    variant: _v,
    size: _s,
    iconLeft: _il,
    iconRight: _ir,
    children: _c,
    className: _cn,
    href: _h,
    ...buttonRest
  } = props

  return (
    <button type={type} className={classes} {...buttonRest}>
      {iconLeft && <span aria-hidden="true">{iconLeft}</span>}
      <span>{children}</span>
      {iconRight && <span aria-hidden="true">{iconRight}</span>}
    </button>
  )
}
