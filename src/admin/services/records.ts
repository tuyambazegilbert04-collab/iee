import type { CollectionAdapter } from '../data/resource'
import type { Operation } from '../data/operation'
/** Mirrors the kinds accepted by save_content_record(). */
export type RecordKind = 'news' | 'project' | 'research' | 'opportunity' | 'resource' | 'community' | 'term' | 'officer' | 'event'
export type PublicationStatus = 'draft' | 'in_review' | 'approved' | 'published' | 'archived'
export type FieldValue = string | boolean
/** Keys are database column names. Form controls hold text and flags; the adapter converts them for storage. */
export type RecordValues = Readonly<Record<string, FieldValue>>
export interface ContentRecord {
  id: string; kind: RecordKind; status: PublicationStatus; publishedAt: string | null
  /** Exact stored change time. A save from an older one is refused. Null when the server withheld the editing state. */
  revision: string | null
  /** The caller's role and assignment allow drafting here. The server decides again on every save. */
  editable: boolean
  values: RecordValues
}
export interface RecordSave { kind: RecordKind; id: string; /** Null creates the record. */ revision: string | null; values: RecordValues; status: PublicationStatus; /** Given when a record is returned to draft. Only the state changes then. */ reason?: string }
/** One stored version, or one return to draft with its reason. Newest first. */
export interface HistoryEntry { id: string; type: 'version' | 'returned'; version: number | null; status: PublicationStatus; at: string; role: string | null; reason: string | null; values: RecordValues | null }
export interface RecordService { /** True when this build's public website shows published records. */ readonly publicSite: boolean; readonly records: CollectionAdapter<ContentRecord>; readonly save: Operation<RecordSave>; readonly history: (kind: RecordKind, id: string) => CollectionAdapter<HistoryEntry> }
