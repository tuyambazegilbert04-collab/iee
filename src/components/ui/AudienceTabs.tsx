import { useId, useRef, useState } from 'react'
import type { HTMLAttributes, KeyboardEvent } from 'react'
import type { AudienceTabItem } from '../../types/design-system'
import { ArchitecturalDivider } from './ArchitecturalDivider'
import { TextLink } from './TextLink'
import { cx } from './cx'

export interface AudienceTabsProps extends HTMLAttributes<HTMLDivElement> {
  readonly prompt?: string
  readonly items: readonly AudienceTabItem[]
  readonly defaultActiveId?: string
}

export function AudienceTabs({
  prompt = 'Find your path at IEEE Univ-Rwanda',
  items,
  defaultActiveId,
  className,
  ...rest
}: AudienceTabsProps) {
  const baseId = useId()
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const initialIndex = Math.max(
    0,
    items.findIndex((item) => item.id === defaultActiveId),
  )
  const [activeId, setActiveId] = useState(items[initialIndex]?.id)

  if (items.length === 0) return null

  const safeIndex = Math.max(0, items.findIndex((item) => item.id === activeId))
  const promptId = `${baseId}-prompt`

  const handleKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let nextIndex: number | null = null

    if (event.key === 'ArrowDown') {
      nextIndex = (index + 1) % items.length
    } else if (event.key === 'ArrowUp') {
      nextIndex = (index - 1 + items.length) % items.length
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = items.length - 1
    }

    if (nextIndex !== null) {
      event.preventDefault()
      setActiveId(items[nextIndex].id)
      tabRefs.current[nextIndex]?.focus()
    }
  }

  return (
    <div className={cx('ds-audience-tabs', className)} {...rest}>
      <div className="ds-audience-tabs__nav">
        <p id={promptId} className="ds-audience-tabs__prompt">
          {prompt}
        </p>

        <ArchitecturalDivider
          variant="angled-left"
          className="ds-audience-tabs__rule"
        />

        <div
          role="tablist"
          aria-labelledby={promptId}
          aria-orientation="vertical"
          className="ds-audience-tabs__list"
        >
          {items.map((item, index) => {
            const isSelected = index === safeIndex
            const tabId = `${baseId}-tab-${encodeURIComponent(item.id)}`
            const panelId = `${baseId}-panel-${encodeURIComponent(item.id)}`

            return (
              <button
                key={item.id}
                ref={(node) => {
                  tabRefs.current[index] = node
                }}
                type="button"
                role="tab"
                id={tabId}
                aria-selected={isSelected}
                aria-controls={panelId}
                tabIndex={isSelected ? 0 : -1}
                className="ds-audience-tabs__tab"
                onClick={() => setActiveId(item.id)}
                onKeyDown={(event) => handleKeyDown(event, index)}
              >
                {item.label}
              </button>
            )
          })}
        </div>
      </div>

      <div data-surface="navy">
        {items.map((item, index) => {
          const isSelected = index === safeIndex
          const tabId = `${baseId}-tab-${encodeURIComponent(item.id)}`
          const panelId = `${baseId}-panel-${encodeURIComponent(item.id)}`

          return (
            <div
              key={item.id}
              role="tabpanel"
              id={panelId}
              aria-labelledby={tabId}
              hidden={!isSelected}
              tabIndex={0}
              className="ds-audience-tabs__panel"
            >
              {item.heading && (
                <h3 className="ds-audience-tabs__panel-title">
                  {item.heading}
                </h3>
              )}
              <p className="ds-audience-tabs__panel-body">{item.description}</p>
              {item.highlights && item.highlights.length > 0 && (
                <ul className="ds-audience-tabs__highlights">
                  {item.highlights.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              )}
              <div>
                <TextLink
                  href={item.ctaHref}
                  variant="chevron-inverse"
                  external={item.external}
                >
                  {item.ctaLabel}
                </TextLink>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
