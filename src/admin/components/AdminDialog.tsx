import { useContext, useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import gsap from 'gsap'
import { useReducedMotion } from '../motion/useAdminMotion'
import { DialogMotion } from '../motion/context'
/** Return focus to the opener, or to the main region when the opener is gone or hidden (e.g. after a breakpoint change). */
function restoreFocus(trigger: HTMLElement | null, root: Element | null | undefined) {
  if (trigger?.isConnected) trigger.focus()
  if (document.activeElement !== trigger || trigger === document.body) root?.querySelector<HTMLElement>('main')?.focus()
}
// The caller can disable animation while native dialog semantics remain intact.
export function AdminDialog({ open, title, kicker, children, onClose, afterClose, className = '' }: { open: boolean; title: string; kicker?: string; children: ReactNode; onClose: () => void; afterClose?: () => void; className?: string }) {
  const dialog = useRef<HTMLDialogElement>(null), trigger = useRef<HTMLElement | null>(null)
  const callbacks = useRef({ onClose, afterClose });
  useEffect(() => { callbacks.current = { onClose, afterClose } }, [onClose, afterClose])
  const reduced = useReducedMotion(), animate = useContext(DialogMotion), id = useId()
  useEffect(() => {
    const el = dialog.current
    if (!el) return
    const panel = el.firstElementChild
    let tween: gsap.core.Tween | undefined, timer: ReturnType<typeof setTimeout> | undefined
    const finish = () => {
      if (!el.open) return
      el.close()
      restoreFocus(trigger.current, el.closest('.admin-root'))
      callbacks.current.afterClose?.()
    }
    if (open) {
      if (!el.open) { trigger.current = document.activeElement as HTMLElement; el.showModal() }
      (el.querySelector<HTMLElement>('[data-initial-focus]') ?? el.querySelector<HTMLElement>('input,button'))?.focus()
      try { if (animate && panel) tween = gsap.fromTo(panel, { opacity: 0, y: reduced ? 0 : 12 }, { opacity: 1, y: 0, duration: reduced ? .12 : .32, clearProps: 'opacity,transform' }) } catch { if (panel instanceof HTMLElement) panel.removeAttribute('style') }
    } else if (el.open) {
      timer = setTimeout(finish, reduced ? 130 : 260)
      try { if (animate && panel) tween = gsap.to(panel, { opacity: 0, y: reduced ? 0 : 8, duration: reduced ? .08 : .2, onComplete: finish }); else finish() } catch { finish() }
    }
    return () => { tween?.kill(); if (timer) clearTimeout(timer); if (panel instanceof HTMLElement) { panel.style.removeProperty('opacity'); panel.style.removeProperty('transform') } }
  }, [open, reduced, animate])
  useEffect(() => {
    const element = dialog.current, root = element?.closest('.admin-root')
    // Only an open dialog owns focus; an idle one must not move it when its screen unmounts.
    return () => { if (element?.open) { element.close(); if (root?.isConnected) restoreFocus(trigger.current, root) } }
  }, [])
  return <dialog ref={dialog} aria-labelledby={id} className={`admin-dialog ${className}`} onCancel={event => { event.preventDefault(); callbacks.current.onClose() }} onKeyDown={event => {
    if (event.key === 'Tab') {
      const focusable = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex]')).filter(element => element.tabIndex >= 0 && !element.matches(':disabled') && !element.closest('[inert]') && element.getClientRects().length > 0)
      const first = focusable[0], last = focusable[focusable.length - 1]
      if (!first) { event.preventDefault(); event.currentTarget.focus() }
      else if (event.shiftKey && (document.activeElement === first || !event.currentTarget.contains(document.activeElement))) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); callbacks.current.onClose() } }} onClick={event => { if (event.target === event.currentTarget) callbacks.current.onClose() }}>
    <div className="admin-dialog__panel"><header><div>{kicker && <p className="admin-kicker">{kicker}</p>}<h2 id={id}>{title}</h2></div><button type="button" onClick={onClose} aria-label={`Close ${title}`}>×</button></header>{children}</div>
  </dialog>
}
