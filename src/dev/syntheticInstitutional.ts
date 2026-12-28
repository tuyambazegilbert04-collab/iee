// Fictional website records, events and forms for the development harness. Generic labels and reserved example.org addresses only.
import type { StaffRole } from '../admin/auth/access'
import { AdapterError } from '../admin/data/errors'
import { startFrom, suggestedNotice, templates } from '../admin/screens/forms/templates'
import { undatedInitial } from '../admin/screens/events/rules'
import { websiteKinds } from '../admin/screens/website/kinds'
import { CONSENT, toKigali } from '../admin/services/recordKinds'
import type { FormAction, FormDraft, FormPurpose, StaffForm } from '../admin/services/forms'
import { keepsRevisions } from '../admin/screens/editorial/lifecycle'
import type { ContentRecord, HistoryEntry, PublicationStatus, RecordKind, RecordSave, RecordValues } from '../admin/services/records'
const day = 86_400_000, iso = (offset: number) => new Date(Date.now() + offset).toISOString(), stamp = () => crypto.randomUUID()
const body = '## Overview\n\nThis sample text shows how approved formatting appears. It has **bold text**, *italic text* and a [sample link](https://example.org/).\n\n- First sample point\n- Second sample point\n\n> A sample quotation.'
type Stored = ContentRecord & { assigned: boolean }
const record = (id: string, kind: RecordKind, status: PublicationStatus, values: RecordValues, assigned = true): Stored => ({ id, kind, status, publishedAt: status === 'published' || status === 'archived' ? iso(-12 * day) : null, revision: 'r1', editable: true, assigned, values: { ...(kind === 'event' ? undatedInitial : websiteKinds[kind].initial), ...values } })
const event = (id: string, status: PublicationStatus, title: string, start: number, hours: number, values: RecordValues, assigned = true) => record(id, 'event', status, { temporal_kind: 'scheduled', title, slug: title.toLowerCase().replaceAll(' ', '-'), category: 'Technical workshop', summary: 'A sample summary for a fictional event used in development.', venue_name: 'Sample hall', starts_at: toKigali(iso(start)), ends_at: toKigali(iso(start + hours * 3_600_000)), ...values }, assigned)
function form(purpose: FormPurpose, status: StaffForm['status'], id: string, assigned = true): StaffForm & { assigned: boolean } {
  const { settings, schema } = startFrom(templates.find(item => item.purpose === purpose)!), published = status === 'published' || status === 'closed'
  return { ...settings, title: `Sample ${settings.title.toLowerCase()}`, slug: `sample-${settings.slug}`, id, status, schema, revision: 1, publishedVersion: published ? 1 : null, versionPublishedAt: published ? iso(-9 * day) : null, publishedSchema: published ? schema : null, privacyNotice: published ? suggestedNotice(purpose, settings.retentionDays) : null, updatedAt: iso(-2 * day), editable: true, assigned }
}
export function createInstitutionalStore() {
  return {
    history: [
      { record: 'n4', id: 'version-2', type: 'version', version: 2, status: 'published', at: iso(-12 * day), role: null, reason: null, values: { title: 'Sample published article', slug: 'sample-published-article', category: 'Announcement', excerpt: 'A sample article that is already published in the development workspace.' } },
      { record: 'n4', id: 'returned-1', type: 'returned', version: null, status: 'in_review', at: iso(-14 * day), role: 'APPROVER', reason: 'Sample reason: the summary needs a clearer first sentence.', values: null },
      { record: 'n4', id: 'version-1', type: 'version', version: 1, status: 'approved', at: iso(-15 * day), role: null, reason: null, values: { title: 'Sample first title', slug: 'sample-published-article', category: 'News report', excerpt: 'A sample earlier summary kept as a stored version.' } },
    ] as (HistoryEntry & { record: string })[],
    website: [
      record('n1', 'news', 'draft', { title: 'Sample reading session report', slug: 'sample-reading-session-report', category: 'News report', excerpt: 'A sample summary for a fictional news article used in development.', has_detail_page: true, body_md: body }),
      record('n2', 'news', 'in_review', { title: 'Sample writing clinic recap', slug: 'sample-writing-clinic-recap', category: 'News report', excerpt: 'A sample summary waiting for review in the development workspace.' }),
      record('n3', 'news', 'approved', { title: 'Sample approved announcement', slug: 'sample-approved-announcement', category: 'Announcement', excerpt: 'A sample announcement that is approved but not yet published.' }),
      record('n4', 'news', 'published', { title: 'Sample published article', slug: 'sample-published-article', category: 'Announcement', excerpt: 'A sample article that is already published in the development workspace.' }),
      record('n5', 'news', 'archived', { title: 'Sample archived notice', slug: 'sample-archived-notice', category: 'Announcement', excerpt: 'A sample notice that was archived in the development workspace.' }),
      record('n6', 'news', 'draft', { title: 'Sample article by another officer', slug: 'sample-article-by-another-officer', category: 'News report', excerpt: 'A sample draft that belongs to another officer.' }, false),
      record('p1', 'project', 'in_review', { title: 'Sample sensor prototype', slug: 'sample-sensor-prototype', technical_domain: 'Embedded systems', project_stage: 'prototype', summary: 'A sample project summary for a fictional student prototype.' }),
      record('r1', 'research', 'published', { title: 'Sample literature note', slug: 'sample-literature-note', entry_type: 'reading_guide', summary: 'A sample reading guide used in the development workspace.' }),
      record('c1', 'community', 'published', { name: 'Sample global society', slug: 'sample-global-society', summary: 'A sample community entry with no local chapter claim.' }),
      record('c2', 'community', 'draft', { name: 'Sample proposed chapter', slug: 'sample-proposed-chapter', affiliation_tier: 'confirmed_sb_chapter', tier_badge_label: 'Chapter', summary: 'A sample chapter entry without a verified charter.' }),
      record('t1', 'term', 'draft', { label: 'Sample term', slug: 'sample-term', is_current: true }),
      record('o1', 'officer', 'draft', { term_id: 't1', role_title: 'Sample chair', responsibility_summary: 'Coordinates sample activities in the development workspace.' }),
      record('o2', 'officer', 'draft', { term_id: 't1', role_title: 'Sample secretary', full_name: 'Sample Officer', responsibility_summary: 'Keeps sample records in the development workspace.', portrait_media_id: 'sample-portrait', [CONSENT]: false }),
      record('op1', 'opportunity', 'published', { name: 'Sample paper contest', slug: 'sample-paper-contest', category: 'Competition', summary: 'A sample opportunity used in the development workspace.', external_url: 'https://example.org/contest' }),
      record('re1', 'resource', 'draft', { title: 'Sample citation guide', slug: 'sample-citation-guide', anchor_id: 'citation-guide', category: 'Writing', summary: 'A sample resource without a link in the development workspace.' }),
    ],
    events: [
      event('event-1', 'published', 'Sample technical workshop', -3_600_000, 3, { format: 'hybrid', online_url: 'https://meet.example.org/sample', is_featured_home: true, registration_mode: 'internal_form', registration_form_id: 'form-2' }),
      event('event-2', 'in_review', 'Sample outreach day', 4 * day, 5, { host_campus: 'Sample campus B' }),
      event('event-3', 'draft', 'Sample online seminar', 9 * day, 2, { format: 'online', venue_name: 'Sample online room' }),
      event('event-4', 'published', 'Sample completed lab session', -8 * day, 3, {}),
      event('event-5', 'draft', 'Sample event by another officer', 12 * day, 2, {}, false),
      record('event-6', 'event', 'published', { title: 'Sample historical visit', slug: 'sample-historical-visit', category: 'Industrial visit', summary: 'A sample historical activity without a confirmed date.', venue_name: 'Sample site' }),
    ],
    forms: [form('project_submission', 'draft', 'form-1'), form('event_registration', 'published', 'form-2'), form('event_feedback', 'closed', 'form-3'), form('volunteer_application', 'archived', 'form-4'), form('contact_inquiry', 'draft', 'form-5', false)],
  }
}
type Store = ReturnType<typeof createInstitutionalStore>
const scoped = (role: StaffRole | undefined, assigned: boolean) => role === 'VIEWER' ? false : assigned || role === 'ADMIN' || role === 'APPROVER' || role === undefined
export const syntheticRecords = (list: readonly Stored[], role: StaffRole | undefined): ContentRecord[] => list.map(item => ({ ...item, editable: scoped(role, item.assigned) }))
export const syntheticForms = (store: Store, role: StaffRole | undefined): StaffForm[] => store.forms.map(item => ({ ...item, editable: scoped(role, item.assigned) }))
const conflict = (message: string) => new AdapterError('conflict', message)
export function saveSyntheticRecord(store: Store, area: 'website' | 'events', { kind, id, revision, values, status, reason }: RecordSave) {
  const list = store[area], existing = list.find(item => item.id === id)
  if ((existing?.revision ?? null) !== revision) throw conflict('Someone else changed this record after you opened it. Nothing was saved. Load the current version, then make your change again.')
  if (values.slug && list.some(item => item.id !== id && item.kind === kind && item.values.slug === values.slug)) throw conflict('Another record already uses this web address. Choose a different one.')
  const next: Stored = { id, kind, status, values, revision: stamp(), editable: true, assigned: true, publishedAt: status === 'published' ? existing?.publishedAt ?? iso(0) : status === 'archived' ? existing?.publishedAt ?? null : null }
  store[area] = existing ? list.map(item => item.id === id ? next : item) : [...list, next]
  const past = store.history.filter(item => item.record === id), version = Math.max(0, ...past.map(item => item.version ?? 0)) + 1
  if (reason !== undefined) store.history.unshift({ record: id, id: stamp(), type: 'returned', version: null, status: existing!.status, at: iso(0), role: 'ADMIN', reason, values: null })
  else if (keepsRevisions(kind) && ['approved', 'published', 'archived'].includes(status)) store.history.unshift({ record: id, id: stamp(), type: 'version', version, status, at: iso(0), role: null, reason: null, values })
}
function current(store: Store, id: string, revision: number | null) {
  const existing = store.forms.find(item => item.id === id)
  if ((existing?.revision ?? null) !== revision) throw conflict('Someone else changed this form after you opened it. Nothing was saved. Load the current version, then make your change again.')
  return existing
}
const replace = (store: Store, id: string, change: Partial<StaffForm>) => { store.forms = store.forms.map(item => item.id === id ? { ...item, ...change, revision: item.revision + 1, updatedAt: iso(0) } : item) }
export function saveSyntheticForm(store: Store, { id, revision, settings, schema }: FormDraft) {
  if (store.forms.some(item => item.id !== id && item.slug === settings.slug)) throw conflict('Another record already uses this web address. Choose a different one.')
  if (current(store, id, revision)) replace(store, id, { ...settings, schema })
  else store.forms = [{ ...settings, schema, id, status: 'draft', revision: 1, publishedVersion: null, versionPublishedAt: null, publishedSchema: null, privacyNotice: null, updatedAt: iso(0), editable: true, assigned: true }, ...store.forms]
}
export function publishSyntheticForm(store: Store, { id, revision, privacyNotice }: { id: string; revision: number; privacyNotice: string }) {
  const form = current(store, id, revision)!
  if (form.privacyNotice === privacyNotice && form.schema === form.publishedSchema) throw conflict('Nothing has changed since the published version, so no new version was created.')
  replace(store, id, { status: 'published', publishedVersion: (form.publishedVersion ?? 0) + 1, versionPublishedAt: iso(0), publishedSchema: form.schema, privacyNotice })
}
export function setSyntheticFormStatus(store: Store, { id, revision, action }: { id: string; revision: number; action: FormAction }) {
  const form = current(store, id, revision)!
  if (action === 'archive' && store.events.some(item => item.values.registration_mode === 'internal_form' && item.values.registration_form_id === id && ['approved', 'published'].includes(item.status))) throw conflict('An approved or published event uses this form for registration. Change that event first.')
  replace(store, id, { status: action === 'close' ? 'closed' : action === 'reopen' ? 'published' : action === 'archive' ? 'archived' : form.publishedVersion === null ? 'draft' : 'closed' })
}
