export type Denial = 'permission' | 'mfa' | 'session'
export type FailureKind = Denial | 'conflict' | 'validation' | 'service'
/** The only error shape screens interpret. Adapters translate provider errors; raw server text is never shown. */
export class AdapterError extends Error {
  readonly kind: FailureKind
  constructor(kind: FailureKind, message: string) { super(message); this.name = 'AdapterError'; this.kind = kind }
}
export function toAdapterError(error: unknown) {
  return error instanceof AdapterError ? error : new AdapterError('service', 'The request failed. Nothing was confirmed as saved. Check the current record before trying again.')
}
export function denialOf(error: unknown): Denial | null {
  return error instanceof AdapterError && (error.kind === 'permission' || error.kind === 'mfa' || error.kind === 'session') ? error.kind : null
}
