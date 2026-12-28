import { AdapterError } from '../data/errors'
import type { ErasureStatus, ProviderId, ProviderSnapshot, SettingsService } from '../services/settings'
import { WORKING_BRANCH_IDENTITY as branch } from '../../types/governance'
import { read, rows } from './client'
import type { LiveClient } from './client'
interface SnapshotRow { provider: ProviderId; metrics_json: Record<string, number>; allowance_json: Record<string, number>; sync_status: ProviderSnapshot['sync']; last_error: string | null; last_synced_at: string }
interface StoredSettings { identity: { display_name: string | null; short_name: string | null; email: string | null; revision: number }; policy: { previous_versions: number; abandoned_hours: number; orphan_cleanup: boolean; revision: number } }
interface JournalRow { isolated: boolean; prepared: number; journaled: number; applied: number; oldest_open_at: string | null; last_applied_at: string | null }
export function createLiveSettings(client: LiveClient): SettingsService {
  const stored = async (signal: AbortSignal) => {
    const found = await read(client.rpc('get_admin_settings'), signal) as StoredSettings | null
    if (!found?.identity || !found.policy) throw new AdapterError('service', 'The service returned an unexpected response.')
    return found
  }
  return {
    // Until something is stored, the form starts from the working names the website already uses.
    identity: { origin: 'live', load: async signal => { const { identity } = await stored(signal); return { status: 'populated', data: [{ displayName: identity.display_name ?? branch.fullName, shortName: identity.short_name ?? branch.shortName, contactEmail: identity.email ?? '', revision: identity.revision }] } } },
    policy: { origin: 'live', load: async signal => { const { policy } = await stored(signal); return { status: 'populated', data: [{ previousVersions: policy.previous_versions, abandonedHours: policy.abandoned_hours, orphanCleanup: policy.orphan_cleanup, revision: policy.revision }] } } },
    providers: { origin: 'live', load: async signal => {
      const found = await rows<SnapshotRow>(client.rpc('get_provider_quota_snapshots'), signal)
      return { status: found.length ? 'populated' : 'empty', data: found.map(row => ({ provider: row.provider, metrics: row.metrics_json, allowance: row.allowance_json, sync: row.sync_status, error: row.last_error, observedAt: row.last_synced_at })) }
    } },
    erasure: { origin: 'live', load: async signal => {
      const row = await read(client.rpc('get_erasure_journal_status'), signal) as JournalRow | null
      if (typeof row?.prepared !== 'number') throw new AdapterError('service', 'The service returned an unexpected response.')
      const status: ErasureStatus = { isolated: row.isolated, prepared: row.prepared, journaled: row.journaled, applied: row.applied, oldestOpenAt: row.oldest_open_at, lastAppliedAt: row.last_applied_at }
      return { status: 'populated', data: [status] }
    } },
    saveIdentity: { available: true, run: async (value, signal) => { await read(client.rpc('save_identity_settings', { p_display_name: value.displayName, p_short_name: value.shortName, p_email: value.contactEmail, p_revision: value.revision }), signal) } },
    savePolicy: { available: true, run: async (value, signal) => { await read(client.rpc('save_media_policy', { p_previous_versions: value.previousVersions, p_abandoned_hours: value.abandonedHours, p_orphan_cleanup: value.orphanCleanup, p_revision: value.revision }), signal) } },
  }
}
