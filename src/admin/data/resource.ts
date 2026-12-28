import { useCallback, useEffect, useRef, useState } from 'react'
import type { AsyncResourceStatus } from '../../types/governance'
import { denialOf } from './errors'
import type { Denial } from './errors'
/** Where records come from. Required everywhere, so fixtures cannot appear unlabelled. */
export type DataOrigin = 'synthetic' | 'live'
/** 'denied' is separate from the canonical states: a refusal is neither an empty collection nor an outage. */
export type ResourceStatus = AsyncResourceStatus | 'denied'
export type Resource<T> = { status: ResourceStatus; data: readonly T[]; origin: DataOrigin; denial?: Denial }
export interface CollectionAdapter<T> { readonly origin: DataOrigin; load(signal: AbortSignal): Promise<{ status: AsyncResourceStatus; data: readonly T[] }> }
export function useCollection<T>(adapter: CollectionAdapter<T>, scope: string | null, revision = 0): Resource<T> {
  const sequence = useRef(0)
  const [resource, setResource] = useState<Omit<Resource<T>, 'origin'> & { scope: string | null; adapter: CollectionAdapter<T>; revision: number }>({ scope: null, adapter, revision, status: 'loading', data: [] })
  useEffect(() => {
    const id = ++sequence.current
    const controller = new AbortController()
    if (scope === null) return () => controller.abort()
    adapter.load(controller.signal).then(result => {
      if (!controller.signal.aborted && sequence.current === id) setResource({ ...result, scope, adapter, revision })
    }).catch(error => {
      if (controller.signal.aborted || sequence.current !== id) return
      const denial = denialOf(error)
      setResource({ scope, adapter, revision, data: [], ...(denial ? { status: 'denied', denial } : { status: 'error' }) })
    })
    return () => controller.abort()
  }, [adapter, scope, revision])
  const { origin } = adapter
  // Never retain data from a previous identity while a new effect is being scheduled.
  if (scope === null) return { status: 'unconfigured', data: [], origin }
  if (resource.scope !== scope || resource.adapter !== adapter) return { status: 'loading', data: [], origin }
  // Same identity: keep committed rows visible during a refresh, but show loading when retrying a failure.
  if (resource.revision !== revision && resource.status !== 'populated') return { status: 'loading', data: [], origin }
  return { status: resource.status, data: resource.data, denial: resource.denial, origin }
}
export function useResource<T>(adapter: CollectionAdapter<T>, scope: string | null) {
  const [revision, setRevision] = useState(0)
  const resource = useCollection(adapter, scope, revision)
  const reload = useCallback(() => setRevision(value => value + 1), [])
  return { resource, reload }
}
export const unconfiguredAdapter: CollectionAdapter<never> = { origin: 'live', load: async () => ({ status: 'unconfigured', data: [] }) }
