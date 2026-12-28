import { useContext, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import gsap from 'gsap'
import { Flip } from 'gsap/Flip'
import { MotionContext } from './context'
function mark(element: HTMLElement, state: string) { element.dataset.motion = state }
const controllers = new Set<object>()
export function motionDiagnostics() { return { controllers: controllers.size, active: gsap.globalTimeline.getChildren(true, true, true).filter(t => t.isActive()).length } }
export function useMotionMode() { return useContext(MotionContext) }
export function useReducedMotion() {
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const change = () => setReduced(query.matches)
    change(); query.addEventListener('change', change)
    return () => query.removeEventListener('change', change)
  }, [])
  return reduced
}
export function useAdminMotion(root: RefObject<HTMLElement | null>, key: string, kind: 'entrance' | 'content' = 'entrance') {
  const reduced = useReducedMotion()
  const mode = useContext(MotionContext)
  useEffect(() => {
    const element = root.current
    if (!element) return
    const controller = {}; controllers.add(controller)
    let context: gsap.Context | undefined
    let observer: IntersectionObserver | undefined
    let disposed = false
    const targets = () => element.querySelectorAll<HTMLElement>('[data-enter], [data-reveal]')
    const settle = () => { for (const el of targets()) { el.style.removeProperty('opacity'); el.style.removeProperty('transform') } }
    try {
      if (mode === 'initialization-failure') throw new Error('Motion initialization unavailable')
      if (mode !== 'normal' || reduced) { settle(); mark(element, reduced ? 'reduced' : 'unavailable') }
      else {
        gsap.registerPlugin(Flip)
        mark(element, 'running')
        context = gsap.context(() => {
          const entrance = Array.from(element.querySelectorAll('[data-enter]'))
          if (entrance.length) gsap.fromTo(entrance, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: kind === 'entrance' ? .6 : .32, stagger: kind === 'entrance' ? .05 : .04, ease: 'power2.out', clearProps: 'opacity,transform', onComplete: () => { mark(element, 'settled') } })
          observer = new IntersectionObserver(entries => {
            if (disposed || !element.isConnected) return
            for (const entry of entries) if (entry.isIntersecting && entry.target.isConnected) {
              observer?.unobserve(entry.target)
              context?.add(() => gsap.fromTo(entry.target, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: .32, clearProps: 'opacity,transform' }))
            }
          })
          element.querySelectorAll('[data-reveal]').forEach(el => observer?.observe(el))
        }, element)
      }
    } catch { context?.revert(); settle(); mark(element, 'fallback') }
    return () => { disposed = true; observer?.disconnect(); context?.revert(); settle(); controllers.delete(controller) }
  }, [root, key, reduced, mode, kind])
}
export function useFlipIndicator(root: RefObject<HTMLElement | null>, key: string) {
  const reduced = useReducedMotion(), mode = useContext(MotionContext)
  const previous = useRef<Flip.FlipState | null>(null)
  useEffect(() => {
    const element = root.current
    if (!element || mode !== 'normal' || reduced) { previous.current = null; return }
    let tween: gsap.core.Timeline | undefined
    try {
      gsap.registerPlugin(Flip)
      if (previous.current) tween = Flip.from(previous.current, { targets: element, duration: .26, ease: 'power2.out', absolute: false })
      previous.current = Flip.getState(element)
    } catch { element.style.removeProperty('transform') }
    return () => { tween?.kill(); gsap.set(element, { clearProps: 'transform' }) }
  }, [root, key, mode, reduced])
}
