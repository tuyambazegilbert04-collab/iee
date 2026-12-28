import { useEffect, useReducer, useRef } from 'react'
import { useNavigate } from 'react-router'
interface Address { /** Record named by the current address. */ addressed: string | undefined; /** Record open on the screen, saved or new. */ selected: string | undefined; isNew: boolean; ready: boolean; exists: boolean; path: (id?: string) => string; show: (id: string) => void; close: () => void }
/** Gives the open record its own address, so it survives a reload, can be linked and follows Back and Forward. */
export function useRecordAddress({ addressed, selected, isNew, ready, exists, path, show, close }: Address) {
  const navigate = useNavigate(), handled = useRef<string | undefined | null>(null), created = useRef<string | undefined>(undefined)
  const [, compare] = useReducer((n: number) => n + 1, 0)
  // Back and Forward can undo an address change before the screen has seen it, so they always compare again.
  useEffect(() => { const again = () => { handled.current = null; compare() }; window.addEventListener('popstate', again); return () => window.removeEventListener('popstate', again) }, [])
  useEffect(() => {
    // A new record gets its address once the saved record has loaded; until then the unsaved-work check may still apply.
    if (isNew) created.current = selected
    else if (created.current !== undefined) { const fresh = created.current === selected && addressed === undefined; created.current = undefined; if (fresh) void navigate(path(selected), { replace: true }) }
    if (!ready || handled.current === addressed) return
    handled.current = addressed
    if (addressed === undefined) { if (selected !== undefined && !isNew) close() } else if (addressed !== selected && exists) show(addressed)
  })
  return {
    /** Moves the address to a record, or back to the list. */
    go: (id?: string) => { if (id !== addressed) void navigate(path(id)) },
    /** The address names a record that does not exist or that this officer cannot open. */
    missing: ready && addressed !== undefined && !exists && selected !== addressed,
  }
}
