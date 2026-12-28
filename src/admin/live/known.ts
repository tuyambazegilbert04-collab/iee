import { AdapterError } from '../data/errors'
import { translate } from './client'
import type { LiveQuery } from './client'
export type Known = readonly [match: string, kind: AdapterError['kind'], message: string]
/** Reads with staff wording for the codes one module can raise. Raw server text is never shown. */
export function knownReader(known: readonly Known[]) {
  const translateKnown = (error: { code?: string; message: string }, status?: number) => {
    const found = status === 401 ? undefined : known.find(([match]) => error.message.includes(match))
    return found ? new AdapterError(found[1], found[2]) : translate(error, status)
  }
  const read = async (query: LiveQuery, signal: AbortSignal) => {
    const { data, error, status } = await query.abortSignal(signal)
    if (error) throw translateKnown(error, status)
    return data
  }
  const rows = async <T>(query: LiveQuery, signal: AbortSignal) => {
    const data = await read(query, signal)
    if (!Array.isArray(data)) throw new AdapterError('service', 'The service returned an unexpected response.')
    return data as T[]
  }
  return { read, rows, translate: translateKnown }
}
