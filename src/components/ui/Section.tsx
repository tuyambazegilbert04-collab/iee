import type { HTMLAttributes, ReactNode } from 'react'
import type {
  SectionSpacing,
  SectionSurface,
  SectionTopDivider,
} from '../../types/design-system'
import { ArchitecturalDivider } from './ArchitecturalDivider'
import { cx } from './cx'

export interface SectionProps extends HTMLAttributes<HTMLElement> {
  readonly as?: 'section' | 'div' | 'aside'
  readonly surface?: SectionSurface
  readonly spacing?: SectionSpacing
  readonly chamfer?: boolean
  readonly chamferBackdrop?: SectionSurface
  readonly topDivider?: SectionTopDivider
  readonly children: ReactNode
}

export function Section({
  as: Tag = 'section',
  surface = 'white',
  spacing = 'default',
  chamfer = false,
  chamferBackdrop,
  topDivider = 'none',
  className,
  children,
  ...rest
}: SectionProps) {
  return (
    <Tag
      data-surface={surface}
      className={cx(
        'ds-section',
        spacing === 'default' && 'ds-section--spacing-default',
        spacing === 'compact' && 'ds-section--spacing-compact',
        spacing === 'none' && 'ds-section--spacing-none',
        chamfer &&
          chamferBackdrop === 'white' &&
          'ds-section--backdrop-white',
        chamfer &&
          chamferBackdrop === 'muted' &&
          'ds-section--backdrop-muted',
        chamfer && chamferBackdrop === 'navy' && 'ds-section--backdrop-navy',
        className,
      )}
      {...rest}
    >
      <div
        aria-hidden="true"
        className={cx('ds-section__bg', chamfer && 'ds-section__bg--chamfer')}
      />

      {topDivider === 'overlap' && (
        <div aria-hidden="true" className="ds-section__overlap-slot">
          <ArchitecturalDivider variant="vertical-overlap" />
        </div>
      )}

      <div className="ds-section__content">
        {topDivider === 'inset' && <ArchitecturalDivider variant="vertical" />}
        {children}
      </div>
    </Tag>
  )
}
