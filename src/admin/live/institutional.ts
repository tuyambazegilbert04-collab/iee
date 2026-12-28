import { AdapterError } from '../data/errors'
import { CONSENT, readValue, recordTables, storedValues, toKigali, fromKigali } from '../services/recordKinds'
import type { ContentRecord, HistoryEntry, PublicationStatus, RecordKind, RecordService } from '../services/records'
import type { FormPurpose, FormSchema, FormService, FormStatus, StaffForm } from '../services/forms'
import { translate } from './client'
import type { LiveClient, LiveQuery } from './client'
type Known = readonly [match: string, kind: AdapterError['kind'], message: string]
/** Codes raised by migrations 0017 and 0018, and the constraints an officer can correct. Raw server text is never shown. */
const known: readonly Known[] = [
  ['CONTENT_CHANGED', 'conflict', 'Someone else changed this record after you opened it. Nothing was saved. Load the current version, then make your change again.'],
  ['CONTENT_NOT_SAVED', 'permission', 'The server refused this change. The record may no longer be assigned to you.'],
  ['CONTENT_VALUES_INVALID', 'validation', 'The server rejected these values. Nothing was changed.'],
  ['CONTENT_RETURN_INVALID', 'conflict', 'This record is already a draft. Load the current version.'],
  ['CONTENT_REASON_INVALID', 'validation', 'Give a reason of 5 to 500 characters. Nothing was changed.'],
  ['EVENT_LINK_INVALID', 'validation', 'The online joining link must start with https://. Nothing was changed.'],
  ['EVENT_FORM_INVALID', 'validation', 'The linked form must be an event registration form that has been published. Nothing was changed.'],
  ['FORM_CHANGED', 'conflict', 'Someone else changed this form after you opened it. Nothing was saved. Load the current version, then make your change again.'],
  ['FORM_SCHEMA_INVALID', 'validation', 'The server rejected the questions. Check labels, choices, limits and conditions. Nothing was changed.'],
  ['FORM_VALUES_INVALID', 'validation', 'The description can hold at most 1,000 characters. Nothing was changed.'],
  ['FORM_WINDOW_INVALID', 'validation', 'The closing time must be after the opening time. Nothing was changed.'],
  ['FORM_WINDOW_ENDED', 'validation', 'The closing time has passed. Set a later closing time and save the draft first.'],
  ['FORM_ARCHIVED', 'conflict', 'This form is archived. Restore it before making changes.'],
  ['FORM_ADDRESS_LOCKED', 'validation', 'The web address and purpose cannot change after a form has been published. Nothing was changed.'],
  ['FORM_LIVE_SETTINGS_RESTRICTED', 'permission', 'This form is published, so its settings need an Admin or Approver with verified MFA. Question changes can still be saved.'],
  ['FORM_NOTICE_INVALID', 'validation', 'The privacy notice must be between 20 and 1,000 characters. Nothing was published.'],
  ['FORM_UNCHANGED', 'conflict', 'Nothing has changed since the published version, so no new version was created.'],
  ['FORM_ACTION_INVALID', 'conflict', 'This form’s state has changed. Reload the page and try again.'],
  ['FORM_IN_USE', 'conflict', 'An approved or published event uses this form for registration. Change that event first.'],
  ['active attendance session', 'conflict', 'An open attendance session uses this form. Close the session first.'],
  ['leadership_single_current_idx', 'conflict', 'Another term is already marked as current. Clear that mark first.'],
  ['resources_anchor_id_key', 'conflict', 'Another resource already uses this page anchor. Choose a different one.'],
  ['_slug_key', 'conflict', 'Another record already uses this web address. Choose a different one.'],
]
export function translateInstitutional(error: { code?: string; message: string }, status?: number) {
  const found = status === 401 ? undefined : known.find(([match]) => error.message.includes(match))
  if (found) return new AdapterError(found[1], found[2])
  if (error.code === '23502') return new AdapterError('validation', 'A required value is missing. Nothing was changed.')
  return translate(error, status)
}
async function read(query: LiveQuery, signal: AbortSignal) {
  const { data, error, status } = await query.abortSignal(signal)
  if (error) throw translateInstitutional(error, status)
  return data
}
async function rows<T>(query: LiveQuery, signal: AbortSignal) {
  const data = await read(query, signal)
  if (!Array.isArray(data)) throw new AdapterError('service', 'The service returned an unexpected response.')
  return data as T[]
}
interface HistoryRow { entry: HistoryEntry['type']; version: number | null; status: PublicationStatus; recorded_at: string; actor_role: string | null; reason: string | null; snapshot: Record<string, unknown> | null }
interface EditorState { kind: RecordKind; id: string; revision: string; can_edit: boolean; consent: string | null }
type Row = Record<string, unknown> & { id: string; publication_status: PublicationStatus; published_at: string | null }
export function createLiveRecords(client: LiveClient, kinds: readonly RecordKind[], publicSite = false): RecordService {
  return {
    publicSite,
    records: { origin: 'live', load: async signal => {
      const [states, ...tables] = await Promise.all([
        rows<EditorState>(client.rpc('list_content_editor_state', { p_kinds: kinds }), signal),
        ...kinds.map(kind => { const { table, columns, readOnly = [] } = recordTables[kind]; return rows<Row>(client.from(table).select(['id', 'publication_status', 'published_at', ...Object.keys(columns), ...readOnly].join(',')), signal) }),
      ])
      const state = new Map(states.map(item => [item.id, item]))
      const data = tables.flatMap((found, i) => found.map((row): ContentRecord => {
        const kind = kinds[i], { columns, readOnly = [] } = recordTables[kind], editing = state.get(row.id), values: Record<string, string | boolean> = {}
        for (const key of [...Object.keys(columns), ...readOnly]) values[key] = readValue(columns[key], row[key])
        if (kind === 'project' || kind === 'officer') { values[CONSENT] = ['confirmed', 'verified_consented', 'historical_owner_authorized'].includes(editing?.consent ?? ''); values.stored_consent = editing?.consent ?? '' }
        return { id: row.id, kind, status: row.publication_status, publishedAt: row.published_at, revision: editing?.revision ?? null, editable: editing?.can_edit === true, values }
      }))
      return { status: data.length ? 'populated' : 'empty', data }
    } },
    save: { available: true, run: async ({ kind, id, revision, values, status, reason }, signal) => {
      if (reason !== undefined) await read(client.rpc('return_content_to_draft', { p_kind: kind, p_id: id, p_expected: revision, p_reason: reason }), signal)
      else await read(client.rpc('save_content_record', { p_kind: kind, p_id: id, p_expected: revision, p_values: storedValues(kind, values), p_status: status }), signal)
    } },
    history: (kind, id) => ({ origin: 'live', load: async signal => {
      const found = await rows<HistoryRow>(client.rpc('list_content_history', { p_kind: kind, p_id: id }), signal), { columns } = recordTables[kind]
      return { status: found.length ? 'populated' : 'empty', data: found.map((row): HistoryEntry => ({ id: `${row.entry}-${row.version ?? row.recorded_at}`, type: row.entry, version: row.version, status: row.status, at: row.recorded_at, role: row.actor_role, reason: row.reason, values: row.snapshot && Object.fromEntries(Object.entries(columns).map(([key, type]) => [key, readValue(type, row.snapshot![key])])) })) }
    } }),
  }
}
interface FormRow { id: string; slug: string; title: string; description: string | null; form_purpose: FormPurpose; status: FormStatus; visibility_mode: string; draft_schema_json: FormSchema; draft_revision: number; duplicate_policy: StaffForm['duplicatePolicy']; max_submissions: number | null; response_opens_at: string | null; response_closes_at: string | null; retention_days: number; published_version: number | null; version_published_at: string | null; published_schema_json: FormSchema | null; privacy_notice_text: string | null; updated_at: string; can_edit: boolean }
export function createLiveForms(client: LiveClient): FormService {
  return {
    forms: { origin: 'live', load: async signal => {
      const found = await rows<FormRow>(client.rpc('list_staff_forms'), signal)
      return { status: found.length ? 'populated' : 'empty', data: found.map((row): StaffForm => ({
        id: row.id, slug: row.slug, title: row.title, description: row.description ?? '', purpose: row.form_purpose, status: row.status, visibility: row.visibility_mode === 'unlisted_token' ? 'unlisted' : 'public', schema: { ...row.draft_schema_json, sections: row.draft_schema_json.sections ?? [] }, revision: row.draft_revision,
        duplicatePolicy: row.duplicate_policy, maxSubmissions: row.max_submissions === null ? '' : String(row.max_submissions), opensAt: row.response_opens_at ? toKigali(row.response_opens_at) : '', closesAt: row.response_closes_at ? toKigali(row.response_closes_at) : '', retentionDays: String(row.retention_days),
        publishedVersion: row.published_version, versionPublishedAt: row.version_published_at, publishedSchema: row.published_schema_json, privacyNotice: row.privacy_notice_text, updatedAt: row.updated_at, editable: row.can_edit === true,
      })) }
    } },
    saveDraft: { available: true, run: async ({ id, revision, settings, schema }, signal) => { await read(client.rpc('save_form_draft', { p_id: id, p_revision: revision, p_title: settings.title, p_slug: settings.slug, p_purpose: settings.purpose, p_description: settings.description, p_schema: schema, p_visibility: settings.visibility === 'unlisted' ? 'unlisted_token' : 'public_slug', p_duplicate_policy: settings.duplicatePolicy, p_max_submissions: settings.maxSubmissions ? Number(settings.maxSubmissions) : null, p_opens_at: fromKigali(settings.opensAt), p_closes_at: fromKigali(settings.closesAt), p_retention_days: Number(settings.retentionDays) }), signal) } },
    publish: { available: true, run: async ({ id, revision, privacyNotice }, signal) => { await read(client.rpc('publish_form_version', { p_id: id, p_revision: revision, p_privacy_notice: privacyNotice }), signal) } },
    setStatus: { available: true, run: async ({ id, revision, action }, signal) => { await read(client.rpc('set_form_status', { p_id: id, p_revision: revision, p_action: action }), signal) } },
  }
}
