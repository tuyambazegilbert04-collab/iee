import type { HTMLAttributes, ReactNode } from 'react'
import type { CategoryTone } from '../../types/design-system'
import { cx } from './cx'

export interface CategoryLabelProps extends HTMLAttributes<HTMLSpanElement> {
  readonly tone?: CategoryTone
  readonly children: ReactNode
}

export function CategoryLabel({
  tone = 'black',
  className,
  children,
  ...rest
}: CategoryLabelProps) {
  return (
    <span
      className={cx(
        'ds-category-label',
        tone === 'black' && 'ds-category-label--black',
        tone === 'gold' && 'ds-category-label--gold',
        tone === 'blue' && 'ds-category-label--blue',
        tone === 'navy' && 'ds-category-label--navy',
        className,
      )}
      {...rest}
    >
      {children}
    </span>
  )
}
