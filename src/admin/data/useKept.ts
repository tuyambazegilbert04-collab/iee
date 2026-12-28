import { useMemo, useState } from 'react'
import { denialOf } from './errors'
import { useResource } from './resource'
import type { CollectionAdapter } from './resource'
/** Keeps the last good rows on screen when a background refresh fails, and says when they were loaded. A refusal still clears them. */
export function useKept<T>(from: (id: string) => CollectionAdapter<T>, id: string | undefined, scope: string | null) {
  const [loaded, setLoaded] = useState<{ at: string; stale: boolean } | null>(null)
  const adapter = useMemo((): CollectionAdapter<T> => {
    const source = id === undefined ? null : from(id), last: { rows: readonly T[] } = { rows: [] }
    return { origin: source?.origin ?? 'live', load: async signal => {
      if (!source) return { status: 'unconfigured', data: [] }
      try {
        const result = await source.load(signal)
        if (!signal.aborted) { last.rows = result.data; setLoaded({ at: new Date().toISOString(), stale: false }) }
        return result
      } catch (error) {
        if (signal.aborted || !last.rows.length || denialOf(error)) throw error
        setLoaded(value => value && { ...value, stale: true })
        return { status: 'populated', data: last.rows }
      }
    } }
  }, [from, id])
  const { resource, reload } = useResource(adapter, id === undefined ? null : scope)
  return { resource, reload, loaded }
}
