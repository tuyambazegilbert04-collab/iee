import type { IdentitySettings, MediaPolicy, ProviderSnapshot } from '../../services/settings'
import { emailError } from '../people/rules'
export type FieldErrors = readonly { fieldId: string; message: string }[]
export function identityErrors(value: IdentitySettings): FieldErrors {
  const email = emailError(value.contactEmail)
  return [
    ...([['identity-display', value.displayName, 'full display name'], ['identity-short', value.shortName, 'short display name']] as const).filter(([, text]) => text.trim().length < 3 || text.trim().length > 160).map(([fieldId, , label]) => ({ fieldId, message: `Enter a ${label} between 3 and 160 characters.` })),
    ...(email ? [{ fieldId: 'identity-email', message: email }] : []),
  ]
}
/** Tighter than op_setting_int() (24–8760 hours, 1–20 versions), matching the approved specimen. */
export function policyErrors(value: MediaPolicy): FieldErrors {
  return Number.isInteger(value.abandonedHours) && value.abandonedHours >= 24 && value.abandonedHours <= 720 ? [] : [{ fieldId: 'policy-hours', message: 'Enter a whole number of hours from 24 to 720.' }]
}
export const STALE_HOURS = 36
export function observation(snapshot: ProviderSnapshot | undefined, now: number) {
  if (!snapshot || snapshot.sync === 'unconfigured') return { state: 'unconfigured', hours: null } as const
  const hours = (now - Date.parse(snapshot.observedAt)) / 3_600_000
  if (!Number.isFinite(hours) || hours > STALE_HOURS || hours < -0.1) return { state: 'stale', hours: Number.isFinite(hours) ? Math.max(0, Math.round(hours)) : null } as const
  return { state: snapshot.sync, hours: Math.max(0, Math.round(hours)) } as const
}
