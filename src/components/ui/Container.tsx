import type { HTMLAttributes, ReactNode } from 'react'
import type { ContainerSize } from '../../types/design-system'
import { cx } from './cx'

export interface ContainerProps extends HTMLAttributes<HTMLElement> {
  readonly as?: 'div' | 'section' | 'header' | 'footer' | 'nav'
  readonly size?: ContainerSize
  readonly children: ReactNode
}

export function Container({
  as: Tag = 'div',
  size = 'default',
  className,
  children,
  ...rest
}: ContainerProps) {
  return (
    <Tag
      className={cx(
        'ds-container',
        size === 'narrow' && 'ds-container--narrow',
        size === 'prose' && 'ds-container--prose',
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  )
}
