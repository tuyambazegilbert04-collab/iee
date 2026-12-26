import type { CollectionAdapter } from '../data/resource'
import type { Operation } from '../data/operation'
export interface IdentitySettings { displayName: string; shortName: string; contactEmail: string; /** Stored revision this value was read at; 0 when nothing is stored. A save from an older revision is refused. */ revision: number }
/** Matches op_setting_int(): media_retained_previous_versions, media_abandoned_hours, media_auto_orphan_cleanup. */
export interface MediaPolicy { previousVersions: number; abandonedHours: number; orphanCleanup: boolean; revision: number }
export type ProviderId = 'supabase' | 'imagekit' | 'brevo' | 'flickr' | 'backups'
/** One row of get_provider_quota_snapshots(). Numbers only: the database rejects secrets and free text here. */
export interface ProviderSnapshot { provider: ProviderId; metrics: Readonly<Record<string, number>>; allowance: Readonly<Record<string, number>>; sync: 'ok' | 'degraded' | 'unconfigured'; error: string | null; observedAt: string }
/** Counts and times only. Erasure targets and receipts never leave the recovery boundary. */
export interface ErasureStatus { isolated: boolean; prepared: number; journaled: number; applied: number; oldestOpenAt: string | null; lastAppliedAt: string | null }
export interface SettingsService {
  readonly identity: CollectionAdapter<IdentitySettings>
  readonly policy: CollectionAdapter<MediaPolicy>
  readonly providers: CollectionAdapter<ProviderSnapshot>
  readonly erasure: CollectionAdapter<ErasureStatus>
  readonly saveIdentity: Operation<IdentitySettings>
  readonly savePolicy: Operation<MediaPolicy>
}
