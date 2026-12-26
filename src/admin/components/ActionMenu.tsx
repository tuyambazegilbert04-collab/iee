import { useEffect, useRef } from 'react'
export interface MenuAction { label: string; disabled?: boolean; danger?: boolean; onSelect: () => void }
/** A disclosure of ordinary buttons, not an ARIA application menu. Tab keeps native semantics. */
export function ActionMenu({ label, accessibleLabel, actions }: { label: string; accessibleLabel?: string; actions: readonly MenuAction[] }) {
  const root = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const element = root.current
    const closeOutside = (event: PointerEvent) => { if (element && event.target instanceof Node && !element.contains(event.target)) element.open = false }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [])
  return <details className="admin-actions" ref={root} onKeyDown={event => { if (event.key === 'Escape' && root.current?.open) { event.preventDefault(); event.stopPropagation(); root.current.open = false; root.current.querySelector('summary')?.focus() } }}>
    <summary aria-label={accessibleLabel}>{label}</summary><div>{actions.map(action => <button key={action.label} type="button" className={action.danger ? 'is-danger' : undefined} disabled={action.disabled} onClick={() => {
      // Focus the summary first: the chosen button is hidden once closed, so a dialog could not return focus to it.
      if (root.current) { root.current.querySelector('summary')?.focus(); root.current.open = false }
      action.onSelect()
    }}>{action.label}</button>)}</div>
  </details>
}
