import type { FieldValue, RecordKind, RecordValues } from './records'
/** How a column is stored. 'count' is an optional positive number, 'order' a display position and 'time' an Africa/Kigali wall-clock value. */
export type ColumnType = 'text' | 'flag' | 'count' | 'order' | 'date' | 'time'
export interface RecordTableSpec { table: string; /** Editable columns, written on every save. */ columns: Readonly<Record<string, ColumnType>>; /** Read for display only. */ readOnly?: readonly string[] }
const base = { slug: 'text' } as const
/** Checked against the column grants in the migrations by scripts/batch-02-check.mjs. */
export const recordTables: Record<RecordKind, RecordTableSpec> = {
  news: { table: 'news_articles', columns: { ...base, title: 'text', excerpt: 'text', category: 'text', has_detail_page: 'flag', body_md: 'text' }, readOnly: ['cover_media_id'] },
  project: { table: 'projects', columns: { ...base, title: 'text', summary: 'text', technical_domain: 'text', project_stage: 'text', host_campus_or_college: 'text', repository_url: 'text', demo_url: 'text', has_detail_page: 'flag', body_md: 'text' }, readOnly: ['cover_media_id'] },
  research: { table: 'research_entries', columns: { ...base, title: 'text', summary: 'text', entry_type: 'text', external_url: 'text', has_detail_page: 'flag', body_md: 'text' } },
  opportunity: { table: 'opportunities', columns: { ...base, name: 'text', category: 'text', summary: 'text', external_url: 'text', eligibility_note: 'text', deadline_at: 'time', display_order: 'order' } },
  resource: { table: 'resources', columns: { ...base, title: 'text', category: 'text', anchor_id: 'text', summary: 'text', external_url: 'text', display_order: 'order' }, readOnly: ['media_asset_id'] },
  community: { table: 'technical_communities', columns: { ...base, name: 'text', affiliation_tier: 'text', tier_badge_label: 'text', summary: 'text', charter_verified: 'flag', charter_reference: 'text', charter_date: 'date', external_url: 'text', cta_label: 'text', body_md: 'text', display_order: 'order' }, readOnly: ['cover_media_id'] },
  term: { table: 'leadership_terms', columns: { ...base, label: 'text', term_start: 'date', term_end: 'date', is_current: 'flag', is_historical_baseline: 'flag' } },
  officer: { table: 'officer_profiles', columns: { term_id: 'text', role_title: 'text', role_group: 'text', full_name: 'text', campus_or_college: 'text', academic_department: 'text', public_email: 'text', responsibility_summary: 'text', display_order: 'order' }, readOnly: ['portrait_media_id'] },
  event: { table: 'events', columns: { ...base, title: 'text', summary: 'text', category: 'text', host_campus: 'text', temporal_kind: 'text', starts_at: 'time', ends_at: 'time', venue_name: 'text', format: 'text', online_url: 'text', registration_mode: 'text', registration_form_id: 'text', external_registration_url: 'text', capacity: 'count', is_featured_home: 'flag', has_detail_page: 'flag', body_md: 'text' }, readOnly: ['cover_media_id', 'timezone'] },
}
/** Consent columns cannot be read directly, so they travel as one flag: confirmed or not. */
export const CONSENT = 'consent_confirmed'
const KIGALI = 7_200_000
/** Rwanda keeps UTC+02:00 all year. */
export const toKigali = (iso: string) => { const time = Date.parse(iso); return Number.isNaN(time) ? '' : new Date(time + KIGALI).toISOString().slice(0, 16) }
export const fromKigali = (value: string) => value ? `${value.slice(0, 16)}:00+02:00` : null
export function readValue(type: ColumnType | undefined, stored: unknown): FieldValue {
  if (type === 'flag') return stored === true
  if (stored === null || stored === undefined) return ''
  return type === 'time' ? toKigali(String(stored)) : String(stored)
}
export function writeValue(type: ColumnType, value: FieldValue | undefined): string | number | boolean | null {
  if (type === 'flag') return value === true
  const text = typeof value === 'string' ? value.trim() : ''
  if (type === 'order') return Number(text || 0)
  if (type === 'count') return text ? Number(text) : null
  if (type === 'time') return fromKigali(text)
  return text || null
}
/** Values sent to save_content_record(). Consent is sent only where the record can carry it. */
export function storedValues(kind: RecordKind, values: RecordValues) {
  const sent: Record<string, string | number | boolean | null> = Object.fromEntries(Object.entries(recordTables[kind].columns).map(([key, type]) => [key, writeValue(type, values[key])]))
  if (kind === 'project') sent.team_consent_confirmed = values[CONSENT] === true
  if (kind === 'officer' && values.portrait_media_id) sent.portrait_consent_status = values[CONSENT] !== true ? 'missing' : values.stored_consent === 'historical_owner_authorized' ? 'historical_owner_authorized' : 'verified_consented'
  // Only the chosen registration method is kept, so an unused form or link never stays public.
  if (kind === 'event') { if (sent.registration_mode !== 'internal_form') sent.registration_form_id = null; if (sent.registration_mode !== 'external_link') sent.external_registration_url = null }
  // The column has a stored default and refuses an empty value.
  if (kind === 'community' && !sent.cta_label) sent.cta_label = 'Explore Community'
  return sent
}
