import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode, KeyboardEvent } from 'react'
import gsap from 'gsap'
import { MetricValue } from './MetricValue'
import { useMotionMode, useReducedMotion, useFlipIndicator } from '../motion/useAdminMotion'
export function OperationalLedger({ items }: { items: readonly { label: string; value: number | null; text?: string; unit?: string; note: string }[] }) {
  return <section className="admin-ledger" aria-label="Operational ledger"><dl>{items.map(item => <div key={item.label}><dt>{item.label}</dt><dd>{item.text ? <span className="admin-ledger__value admin-ledger__value--text">{item.text}</span> : <MetricValue value={item.value} unit={item.unit} />}<small>{item.note}</small></dd></div>)}</dl></section>
}
export function AttentionPanel({ tabs }: { tabs: readonly { id: string; label: string; title: string; content: ReactNode }[] }) {
  const id = useId(), [index, setIndex] = useState(0), root = useRef<HTMLElement>(null), indicator = useRef<HTMLSpanElement>(null)
  const [outgoing, setOutgoing] = useState<number | null>(null)
  const reduced = useReducedMotion(), mode = useMotionMode()
  const choose = (next: number) => { if (next !== index) { setOutgoing(index); setIndex(next) } }
  useFlipIndicator(indicator, String(index))
  useEffect(() => {
    const el = root.current
    if (!el) return
    if (mode !== 'normal' || reduced) { let cancelled = false; queueMicrotask(() => { if (!cancelled) setOutgoing(null) }); return () => { cancelled = true } }
    let context: gsap.Context | undefined
    try { context = gsap.context(() => {
      gsap.fromTo(el.querySelector('[data-active=true]'), { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: .32, clearProps: 'opacity,transform' })
      const previous = el.querySelector('[data-exiting=true]')
      if (previous) gsap.to(previous, { opacity: 0, y: -8, duration: .2, onComplete: () => setOutgoing(null) })
    }, el) } catch { queueMicrotask(() => setOutgoing(null)) }
    return () => context?.revert()
  }, [index, mode, reduced])
  const change = (event: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const keys: Record<string, number> = { ArrowRight: (i + 1) % tabs.length, ArrowDown: (i + 1) % tabs.length, ArrowLeft: (i - 1 + tabs.length) % tabs.length, ArrowUp: (i - 1 + tabs.length) % tabs.length, Home: 0, End: tabs.length - 1 }
    if (event.key in keys) { event.preventDefault(); const next = keys[event.key]; choose(next); root.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus() }
  }
  return <section ref={root} className="admin-attention"><div><p className="admin-prompt">Where would you like to focus?</p><div className="admin-connector" aria-hidden="true" /><div role="tablist" aria-label="Operational attention">{tabs.map((tab, i) => <button key={tab.id} id={`${id}-tab-${tab.id}`} type="button" role="tab" aria-selected={index === i} aria-controls={`${id}-panel-${tab.id}`} tabIndex={index === i ? 0 : -1} onClick={() => choose(i)} onKeyDown={event => change(event, i)}>{tab.label}{index === i && <span ref={indicator} aria-hidden="true">↗</span>}</button>)}</div></div><div className="admin-attention__panels">{tabs.map((tab, i) => <section key={tab.id} id={`${id}-panel-${tab.id}`} role="tabpanel" aria-labelledby={`${id}-tab-${tab.id}`} tabIndex={i === index ? 0 : -1} aria-hidden={i !== index} inert={i !== index} data-active={i === index} data-exiting={i === outgoing && i !== index} hidden={i !== index && i !== outgoing}><div><h2>{tab.title}</h2>{tab.content}</div></section>)}</div></section>
}
export function StatusBadge({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warning' | 'success' }) { return <span className={`admin-badge admin-badge--${tone}`}>{children}</span> }
export function QuotaMeter({ used, limit }: { used: number | null; limit: number | null }) {
  const known = used !== null && limit !== null && Number.isFinite(used) && Number.isFinite(limit) && limit > 0 && used >= 0
  const fill = useRef<HTMLSpanElement>(null), reduced = useReducedMotion(), mode = useMotionMode()
  const fraction = known ? Math.min(used / limit, 1) : 0
  useEffect(() => {
    const element = fill.current
    if (!element || !known || mode !== 'normal' || reduced) return
    let tween: gsap.core.Tween | undefined
    try { tween = gsap.fromTo(element, { scaleX: 0 }, { scaleX: fraction, duration: .32, ease: 'power2.out' }) } catch { element.style.transform = `scaleX(${fraction})` }
    return () => { tween?.kill(); element.style.transform = `scaleX(${fraction})` }
  }, [fraction, known, reduced, mode])
  return <div className="admin-quota"><p>{known ? `${used} of ${limit} units (diagnostic)` : 'Provider observation unavailable'}</p>{known && <div className="admin-meter" role="meter" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={Math.min(used, limit)} aria-label="Diagnostic provider usage"><span ref={fill} style={{ transform: `scaleX(${fraction})` }} /></div>}<small>Observations do not authorize sending. The reservation ledger remains authoritative.</small></div>
}
