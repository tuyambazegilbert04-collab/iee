import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { useMotionMode, useReducedMotion } from '../motion/useAdminMotion'
/** Final accessible value is stable; only the aria-hidden visual copy counts up. */
export function MetricValue({ value, unit }: { value: number | null; unit?: string }) {
  const element = useRef<HTMLSpanElement>(null), reduced = useReducedMotion(), mode = useMotionMode()
  const known = value !== null && Number.isFinite(value) && value >= 0
  const final = known ? Math.round(value).toLocaleString() : '—'
  useEffect(() => {
    const el = element.current
    if (!el) return
    // Effect cleanup can restore the previous number after React commits a new value.
    // Always settle the visual copy before deciding whether animation is available.
    el.textContent = final
    if (!known || mode !== 'normal' || reduced) return
    const state = { value: 0 }
    let tween: gsap.core.Tween | undefined
    try { tween = gsap.to(state, { value, duration: .6, ease: 'power2.out', onUpdate: () => { el.textContent = Math.round(state.value).toLocaleString() }, onComplete: () => { el.textContent = final } }) } catch { el.textContent = final }
    return () => { tween?.kill(); el.textContent = final }
  }, [value, final, known, reduced, mode])
  return <span className="admin-ledger__value"><span className="sr-only">{final}</span><span ref={element} aria-hidden="true">{final}</span>{unit && known && <small className="admin-ledger__unit"> {unit}</small>}</span>
}
