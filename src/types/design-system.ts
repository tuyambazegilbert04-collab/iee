import type { ReactNode } from 'react'

export type ContainerSize = 'default' | 'narrow' | 'prose'

export type SectionSurface = 'white' | 'muted' | 'navy'
export type SectionSpacing = 'default' | 'compact' | 'none'
export type SectionTopDivider = 'none' | 'overlap' | 'inset'

export type DividerVariant =
  | 'vertical'
  | 'vertical-overlap'
  | 'angled-left'
  | 'horizontal'

export type HeadingLevel = 'h1' | 'h2' | 'h3'
export type SectionHeadingAlign = 'centered' | 'split'

export type ButtonVariant = 'pill-outline' | 'pill-solid' | 'pill-inverse'
export type ButtonSize = 'default' | 'compact'

export type IconButtonTone = 'default' | 'inverse' | 'overlay'

export type TextLinkVariant =
  | 'chevron'
  | 'chevron-secondary'
  | 'chevron-inverse'
  | 'inline'

export type ImageRatio = '16/9' | '16/10' | '4/3' | 'portrait' | 'square'

export type CategoryTone = 'black' | 'gold' | 'blue' | 'navy'

export type ContentPanelVariant = 'navy' | 'muted' | 'bordered' | 'hero-split'

export interface BreadcrumbItem {
  readonly label: string
  readonly href?: string
}

export interface AudienceTabItem {
  readonly id: string
  readonly label: string
  readonly heading?: string
  readonly description: string
  readonly highlights?: readonly string[]
  readonly ctaLabel: string
  readonly ctaHref: string
  readonly external?: boolean
}

export interface CardImageSpec {
  readonly src: string
  readonly alt: string
  readonly width: number
  readonly height: number
  readonly focalPoint?: string
  readonly priority?: boolean
}

export interface WithOptionalAction {
  readonly action?: ReactNode
}
