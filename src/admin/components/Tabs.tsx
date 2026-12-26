import { useId, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { useFlipIndicator } from '../motion/useAdminMotion'
export interface TabItem { id: string; label: string; count?: string; content: ReactNode }
/** Section tabs. All panels stay mounted, so filters and drafts survive a tab change. */
export function Tabs({ label, tabs }: { label: string; tabs: readonly TabItem[] }) {
  const id = useId(), [selected, setSelected] = useState(tabs[0]?.id), list = useRef<HTMLDivElement>(null), indicator = useRef<HTMLSpanElement>(null)
  const index = Math.max(0, tabs.findIndex(tab => tab.id === selected))
  useFlipIndicator(indicator, String(index))
  const move = (event: KeyboardEvent) => {
    const last = tabs.length - 1, next = ({ ArrowRight: index === last ? 0 : index + 1, ArrowLeft: index === 0 ? last : index - 1, Home: 0, End: last } as Record<string, number>)[event.key]
    if (next === undefined) return
    event.preventDefault(); setSelected(tabs[next].id)
    list.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus()
  }
  return <div><div className="admin-tabs" role="tablist" aria-label={label} ref={list}>{tabs.map((tab, i) => <button key={tab.id} type="button" role="tab" id={`${id}-t-${tab.id}`} aria-controls={`${id}-p-${tab.id}`} aria-selected={i === index} tabIndex={i === index ? 0 : -1} onClick={() => setSelected(tab.id)} onKeyDown={move}>{tab.label}{tab.count && <> <span className="admin-count">{tab.count}</span></>}{i === index && <span ref={indicator} className="admin-tabs__indicator" aria-hidden="true" />}</button>)}</div>
    {tabs.map((tab, i) => <div key={tab.id} role="tabpanel" id={`${id}-p-${tab.id}`} aria-labelledby={`${id}-t-${tab.id}`} hidden={i !== index}>{tab.content}</div>)}</div>
}
