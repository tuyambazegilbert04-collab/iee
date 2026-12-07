import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  MouseEvent,
  ReactNode,
} from 'react'
import type { ButtonSize, ButtonVariant } from '../../types/design-system'
import { SmartLink } from './SmartLink'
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
    Omit<
      ButtonHTMLAttributes<HTMLButtonElement>,
      'children' | 'className' | 'aria-disabled'
    > {
  readonly href?: undefined
  readonly external?: never
}

export interface LinkButtonProps
  extends SharedButtonProps,
    Omit<
      AnchorHTMLAttributes<HTMLAnchorElement>,
      'children' | 'className' | 'aria-disabled'
    > {
  readonly href: string
  readonly external?: boolean
  readonly disabled?: boolean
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
      disabled = false,
      variant: _v,
      size: _s,
      iconLeft: _il,
      iconRight: _ir,
      children: _c,
      className: _cn,
      target,
      rel,
      tabIndex,
      onClick,
      ...anchorRest
    } = props

    const opensNewTab = !disabled && (external || target === '_blank')

    const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
      if (disabled) {
        event.preventDefault()
        return
      }
      onClick?.(event)
    }

    return (
      <SmartLink
        href={disabled ? undefined : href}
        role={disabled ? 'link' : undefined}
        aria-disabled={disabled ? true : undefined}
        tabIndex={disabled ? -1 : tabIndex}
        target={opensNewTab ? '_blank' : target}
        rel={opensNewTab ? 'noopener noreferrer' : rel}
        className={classes}
        onClick={handleClick}
        {...anchorRest}
      >
        {iconLeft && <span aria-hidden="true">{iconLeft}</span>}
        <span>{children}</span>
        {opensNewTab && <span className="sr-only"> (opens in a new tab)</span>}
        {(iconRight ?? (opensNewTab ? '↗' : null)) && (
          <span aria-hidden="true">{iconRight ?? '↗'}</span>
        )}
      </SmartLink>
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
