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
  readonly chamferBackdrop?: 'white' | 'muted'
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
  const sectionNode = (
    <Tag
      data-surface={surface === 'navy' ? 'dark' : undefined}
      className={cx(
        'ds-section',
        surface === 'white' && 'ds-section--white',
        surface === 'muted' && 'ds-section--muted',
        surface === 'navy' && 'ds-section--navy dark-surface',
        spacing === 'compact' && 'ds-section--compact',
        spacing === 'none' && 'ds-section--none',
        chamfer && 'ds-section--chamfer',
        className,
      )}
      {...rest}
    >
      {topDivider === 'overlap' && (
        <ArchitecturalDivider variant="vertical-overlap" />
      )}
      {topDivider === 'inset' && <ArchitecturalDivider variant="vertical" />}
      {children}
    </Tag>
  )

  if (chamfer && chamferBackdrop) {
    return (
      <div
        className={cx(
          chamferBackdrop === 'white' && 'ds-chamfer-backdrop--white',
          chamferBackdrop === 'muted' && 'ds-chamfer-backdrop--muted',
        )}
      >
        {sectionNode}
      </div>
    )
  }

  return sectionNode
}
