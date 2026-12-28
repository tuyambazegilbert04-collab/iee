import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useBlocker } from 'react-router'
import { AdminDialog } from '../../components/AdminDialog'
import { Button } from '../../../components/ui'
/** Asks before unsaved work is discarded: another record, another page, a reload or a closed tab. */
export function useUnsavedGuard(dirty: boolean, subject: string): { guard: (proceed: () => void) => void; dialog: ReactNode } {
  const [waiting, setWaiting] = useState<(() => void) | null>(null)
  // True while a step the officer already confirmed runs, so an address change inside it does not ask twice.
  const agreed = useRef(false)
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && !agreed.current && currentLocation.pathname !== nextLocation.pathname)
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  const guard = useCallback((proceed: () => void) => { if (dirty) setWaiting(() => proceed); else proceed() }, [dirty])
  const blocked = blocker.state === 'blocked', stay = () => { setWaiting(null); if (blocked) blocker.reset() }
  const discard = () => { const proceed = waiting; setWaiting(null); if (blocked) blocker.proceed(); else { agreed.current = true; try { proceed?.() } finally { agreed.current = false } } }
  return { guard, dialog: <AdminDialog open={blocked || waiting !== null} kicker="Unsaved changes" title={`Discard changes to this ${subject}?`} onClose={stay}><div className="admin-form"><p>Your changes have not been saved. If you continue, they are lost.</p><div className="admin-savebar"><Button data-initial-focus variant="pill-solid" onClick={stay}>Keep editing</Button><Button className="admin-danger" onClick={discard}>Discard changes</Button></div></div></AdminDialog> }
}
