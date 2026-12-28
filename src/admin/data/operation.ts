import { useCallback, useEffect, useRef, useState } from 'react'
import { toAdapterError } from './errors'
import type { AdapterError } from './errors'
/** A write either has a verified backend contract or states why it cannot run. There is no silent no-op. */
export type Operation<Input, Result = void> =
  | { readonly available: true; run(input: Input, signal: AbortSignal): Promise<Result> }
  | { readonly available: false; readonly reason: string }
export type Outcome = 'committed' | 'failed' | 'ignored'
/** Duplicate-submit guard, abort on unmount and rejection capture for every administration form. */
export function useSubmit() {
  const [pending, setPending] = useState(false), [failure, setFailure] = useState<AdapterError | null>(null)
  const gate = useRef(false), controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  const submit = useCallback(async (run: (signal: AbortSignal) => Promise<void>): Promise<Outcome> => {
    if (gate.current) return 'ignored'
    gate.current = true
    const current = controller.current = new AbortController()
    setPending(true); setFailure(null)
    try { await run(current.signal); return current.signal.aborted ? 'ignored' : 'committed' }
    catch (error) { if (current.signal.aborted) return 'ignored'; setFailure(toAdapterError(error)); return 'failed' }
    finally { gate.current = false; if (!current.signal.aborted) setPending(false) }
  }, [])
  const clear = useCallback(() => setFailure(null), [])
  return { pending, failure, submit, clear }
}
