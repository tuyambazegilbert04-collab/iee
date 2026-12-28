import { useId, useRef } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { useFlipIndicator } from '../motion/useAdminMotion'
export interface SectionTab { id: string; label: string; count?: string }
/** Section tabs whose selection belongs to the screen, for tabs that other actions can open. Same markup and keys as Tabs. */
export function SectionTabs({ label, tabs, selected, onSelect, children }: { label: string; tabs: readonly SectionTab[]; selected: string; onSelect: (id: string) => void; children: ReactNode }) {
  const id = useId(), list = useRef<HTMLDivElement>(null), indicator = useRef<HTMLSpanElement>(null), index = Math.max(0, tabs.findIndex(tab => tab.id === selected))
  useFlipIndicator(indicator, String(index))
  const move = (event: KeyboardEvent) => {
    const last = tabs.length - 1, next = ({ ArrowRight: index === last ? 0 : index + 1, ArrowLeft: index === 0 ? last : index - 1, Home: 0, End: last } as Record<string, number>)[event.key]
    if (next === undefined) return
    event.preventDefault(); onSelect(tabs[next].id); list.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus()
  }
  return <div><div className="admin-tabs" role="tablist" aria-label={label} ref={list}>{tabs.map((tab, i) => <button key={tab.id} type="button" role="tab" id={`${id}-t-${tab.id}`} aria-controls={`${id}-p`} aria-selected={i === index} tabIndex={i === index ? 0 : -1} onClick={() => onSelect(tab.id)} onKeyDown={move}>{tab.label}{tab.count !== undefined && <> <span className="admin-count">{tab.count}</span></>}{i === index && <span ref={indicator} className="admin-tabs__indicator" aria-hidden="true" />}</button>)}</div>
    <div role="tabpanel" id={`${id}-p`} aria-labelledby={`${id}-t-${tabs[index].id}`}>{children}</div></div>
}
