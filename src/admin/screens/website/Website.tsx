import { useState } from 'react'
import type { ReactNode } from 'react'
import { can, canEnter } from '../../auth/access'
import type { AccessSnapshot } from '../../auth/access'
import { AdminDialog } from '../../components/AdminDialog'
import { OperationalLedger } from '../../components/Editorial'
import { DetailList, RecordStatus, RecordTable, TaskButton } from '../../components/Records'
import { ListFilter } from '../../components/ListFilter'
import { SectionTabs } from '../../components/SectionTabs'
import { AccessBoundary, Notification, Provenance, ResourceBoundary } from '../../components/States'
import { CONSENT } from '../../services/recordKinds'
import type { ContentRecord, PublicationStatus, RecordService, RecordValues } from '../../services/records'
import { AdminShell } from '../../shell/AdminShell'
import { Button } from '../../../components/ui'
import { Markdown } from '../../../components/content/Markdown'
import { WORKING_BRANCH_IDENTITY as branch } from '../../../types/governance'
import { fieldErrors, text } from '../editorial/fields'
import { canCreate, isLeadership, statusLabels, statusTones } from '../editorial/lifecycle'
import { RecordEditor } from '../editorial/RecordEditor'
import { useRecordWorkspace } from '../editorial/useRecordWorkspace'
import { useUnsavedGuard } from '../editorial/useUnsavedGuard'
import { collections, needsCharter, publicPath, tiers, websiteKinds } from './kinds'
import type { WebsiteKind } from './kinds'
const day = (value: string) => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Kigali' })
const nameOf = (record: ContentRecord) => text(record.values, websiteKinds[record.kind as WebsiteKind].titleKey) || 'Untitled record'
const summaryOf = (values: RecordValues) => text(values, 'excerpt') || text(values, 'summary') || text(values, 'responsibility_summary')
/** What still blocks publication, or a short fact about the record. */
function gate(record: ContentRecord, terms: readonly ContentRecord[]) {
  const { values, kind, status } = record, open = status !== 'published' && status !== 'archived'
  if (kind === 'project' && open && values[CONSENT] !== true) return 'Team consent needed to publish'
  if (kind === 'community') { const tier = tiers.find(item => item.value === values.affiliation_tier)?.label; return open && needsCharter(values) && (values.charter_verified !== true || !text(values, 'charter_reference')) ? `${tier} · verified charter needed to publish` : tier }
  if (kind === 'officer') { const term = terms.find(item => item.id === values.term_id); return [text(values, 'full_name') || 'Vacant', term && `${text(term.values, 'label')}${term.status === 'published' ? '' : ' (term not published)'}`].filter(Boolean).join(' · ') }
  if (kind === 'term') return values.is_current === true ? 'Current term' : values.is_historical_baseline === true ? 'Historical record' : undefined
  return text(values, 'category') || text(values, 'technical_domain') || undefined
}
export function Website({ access, service, basePath = '/admin', onSignOut, onVerify, home }: { access: AccessSnapshot; service: RecordService; basePath?: string; onSignOut?: () => Promise<void>; onVerify?: () => void; home: ReactNode }) {
  const { publicSite } = service
  const allowed = canEnter(access, 'website'), scope = allowed && access.status === 'active' ? `${access.identity}:${access.role}:${access.aal}` : null
  const workspace = useRecordWorkspace(service, scope), { resource, kind, values, dirty } = workspace
  const [tab, setTab] = useState('news'), [query, setQuery] = useState(''), [state, setState] = useState<PublicationStatus | ''>(''), [notice, setNotice] = useState(''), [homepage, setHomepage] = useState(false)
  const { guard, dialog } = useUnsavedGuard(dirty, 'record')
  const all = resource.data, ready = resource.status === 'populated' || resource.status === 'empty', synthetic = service.records.origin === 'synthetic', terms = all.filter(item => item.kind === 'term')
  const collection = collections.find(item => item.id === tab)!, inTab = all.filter(item => collection.kinds.includes(item.kind as WebsiteKind)), search = query.trim().toLowerCase()
  const shown = inTab.filter(item => (!state || item.status === state) && (!search || `${nameOf(item)} ${text(item.values, 'slug')} ${text(item.values, 'full_name')}`.toLowerCase().includes(search))).sort((a, b) => nameOf(a).localeCompare(nameOf(b)))
  const creatable = (kinds: readonly WebsiteKind[]) => kinds.filter(item => canCreate(access, item)), makers = creatable(collection.kinds), total = (...states: PublicationStatus[]) => ready ? all.filter(item => states.includes(item.status)).length : null
  const focusEditor = () => requestAnimationFrame(() => { const pane = document.getElementById('record-editor'); pane?.scrollIntoView({ block: 'nearest' }); pane?.focus({ preventScroll: true }) })
  const open = (next: ContentRecord) => { if (next.id === workspace.selectedId) focusEditor(); else guard(() => { setNotice(''); workspace.open(next); focusEditor() }) }
  const create = (next: WebsiteKind) => guard(() => { setNotice(''); setTab(collections.find(item => item.kinds.includes(next))!.id); workspace.create(next, websiteKinds[next].initial); focusEditor() })
  const base = kind && kind !== 'event' ? websiteKinds[kind] : null
  const termOptions = terms.map(term => ({ value: term.id, label: `${text(term.values, 'label')}${term.status === 'published' ? '' : ` (${statusLabels[term.status].toLowerCase()})`}` }))
  const spec = base && base.kind === 'officer' ? { ...base, fields: base.fields.map(field => field.key === 'term_id' ? { ...field, options: termOptions } : field) } : base
  const publishable = access.status === 'active' && access.permissions.includes('content.publish')
  const term = values && kind === 'officer' ? terms.find(item => item.id === values.term_id) : undefined
  const media = values && (values.cover_media_id || values.portrait_media_id || values.media_asset_id)
  return <AdminShell access={access} basePath={basePath} onSignOut={onSignOut} page={{ title: 'Public website content', crumbs: ['Public Website'] }}
    introduction="Draft, review and publish news, projects, research, communities, leadership, opportunities and resources."
    tasks={allowed ? <><h2 className="admin-tasks__title">Content actions</h2><ul><TaskButton title="Write a news article" hint="Starts as a private draft" blocked={!canCreate(access, 'news') && 'Your role can read content only'} onClick={() => create('news')} /><TaskButton title="Review submitted work" hint={ready ? `${total('in_review')} waiting for review` : 'Loading records'} blocked={!ready && 'Records are not loaded'} onClick={() => { setState('in_review'); const next = collections.find(item => all.some(row => row.status === 'in_review' && item.kinds.includes(row.kind as WebsiteKind))); if (next) setTab(next.id) }} /><TaskButton title="Homepage introduction" hint="See what is available" onClick={() => setHomepage(true)} /></ul></> : <p>Content permission is required.</p>}>
    <AccessBoundary access={access} hub="website" action={home}>
      <div className="overview-context"><span>ADMIN-002</span><Provenance origin={service.records.origin} /></div>
      <OperationalLedger items={[{ label: 'Content records', value: ready ? all.length : null, note: ready ? `${total('draft')} in draft` : 'Records unavailable' }, { label: 'In review', value: total('in_review'), note: 'Waiting for an Admin or Approver' }, { label: 'Published', value: total('published'), note: publicSite ? 'Shown on the public website' : 'Public in the database; website pages unchanged' }, { label: 'Archived', value: total('archived'), note: 'Kept, and can return to draft' }]} />
      <section className="admin-workspace" aria-label="Website content" tabIndex={-1}>
        {notice && <Notification kind="success" onDismiss={() => setNotice('')}>{notice}{synthetic && ' Synthetic preview: no institutional record was changed.'}</Notification>}
        <div className="admin-callout" role="note"><strong>{publicSite ? 'Publishing changes the public website' : 'Publishing does not change the website pages yet'}</strong><p>{publicSite ? 'Published records appear on their public pages. Photographs and historical entries built into the website stay as they are.' : 'Published records become public in the database. The website keeps showing its built-in pages until the branch switches it to published records.'}</p></div>
        <SectionTabs label="Content collections" selected={tab} onSelect={setTab} tabs={collections.map(item => ({ id: item.id, label: item.label, count: ready ? String(all.filter(row => item.kinds.includes(row.kind as WebsiteKind)).length) : undefined }))}>
          <ResourceBoundary status={resource.status === 'empty' ? 'populated' : resource.status} denial={resource.denial} retry={workspace.reload}>
            <div className="b2-editor-split"><div className="admin-stack">
              <ListFilter label="Filter content" searchId="content-search" searchLabel="Search title or web address" query={query} onQuery={setQuery} shown={shown.length} total={inTab.length} choices={[{ id: 'content-state', label: 'State', all: 'All states', value: state, options: statusLabels, onChange: value => setState(value as PublicationStatus | '') }]} />
              <div className="b2-listbar">{makers.map(item => <Button key={item} onClick={() => create(item)}>Create {websiteKinds[item].singular.toLowerCase()}</Button>)}{!makers.length && <p className="admin-help">Your role can read these records but cannot create them.</p>}{tab === 'communities' && makers.length > 0 && !makers.includes('officer') && <p className="admin-help">Leadership terms and profiles are read-only here: they need an Admin with verified MFA.</p>}</div>
              {shown.length ? <RecordTable caption={`${collection.label} records`} rows={shown} selectedId={workspace.selectedId} columns={[
                { key: 'name', label: 'Record', render: row => <><button type="button" className="admin-link" aria-current={row.id === workspace.selectedId || undefined} onClick={() => open(row)}>{nameOf(row)}</button><small>{websiteKinds[row.kind as WebsiteKind].singular}{gate(row, terms) && ` · ${gate(row, terms)}`}</small></> },
                { key: 'state', label: 'State', render: row => <RecordStatus tone={statusTones[row.status]}>{statusLabels[row.status]}</RecordStatus> },
                { key: 'date', label: 'Published', render: row => row.publishedAt ? day(row.publishedAt) : '—' }]} />
                : <section className="admin-card b2-empty"><h3>{inTab.length ? 'No records match these filters' : `No ${collection.label.toLowerCase()} records yet`}</h3><p>{inTab.length ? 'Reset the filters to see every record in this collection.' : makers.length ? 'Create a draft to start. Nothing is public until it is published.' : 'Records appear here once an officer creates them.'}</p></section>}
            </div>
            {spec && values && kind ? <RecordEditor key={workspace.selectedId} service={service} access={access} workspace={workspace} spec={spec} onVerify={onVerify && (() => guard(onVerify))} onDone={message => { setNotice(message) }}
              errorsFor={(current, target) => [...fieldErrors(spec.fields, current), ...(spec.rules?.(current, target) ?? [])]}
              badges={kind === 'officer' && term && term.status !== 'published' ? <span className="b2-time-pill">Term not published</span> : undefined}
              aside={<>
                <div className="b2-note"><h3>{kind === 'officer' ? 'Portrait' : 'Images and files'}</h3><p>{media ? 'An item from the media library is attached. It keeps its stored description and credit.' : 'Nothing is attached.'} Choosing or uploading media is not available yet; it arrives with the media library screen.</p></div>
                <div className="b2-seo-card"><h3 className="admin-kicker">Search and social preview</h3><p className="b2-seo-card__url">{window.location.host}{publicPath(kind, values)}</p><p className="b2-seo-card__title">{text(values, spec.titleKey) || `Untitled ${spec.singular.toLowerCase()}`} | {branch.shortName}</p><p className="b2-seo-card__desc">{summaryOf(values) || 'The summary appears here.'}</p><p className="admin-help">Built from the title and summary. It cannot be edited separately.</p></div>
                <p className="admin-help"><strong>Scheduled publishing:</strong> not available yet. {publishable ? 'Publish when the record should become public.' : 'An Admin or Approver publishes when the record should become public.'}</p>
              </>}
              publishDetails={[{ label: 'Web address', value: publicPath(kind, values) }, ...(term ? [{ label: 'Leadership term', value: `${text(term.values, 'label')} · ${statusLabels[term.status]}` }] : [])]}
              publishWarning={kind === 'officer' && term?.status !== 'published' ? <p><strong>This profile stays hidden until its leadership term is published.</strong></p> : kind === 'officer' && text(values, 'public_email') ? <p>The email address on this profile becomes visible to everyone.</p> : undefined}
              preview={<><p className="admin-kicker">{spec.singular}{gateLabel(kind, values)}</p><h3>{text(values, spec.titleKey) || 'Untitled'}</h3>{text(values, 'full_name') && <p>{text(values, 'full_name')}</p>}<p>{summaryOf(values) || (isLeadership(kind) ? '' : 'No summary yet.')}</p>{text(values, 'body_md') && values.has_detail_page !== false && <div className="b2-preview-prose"><Markdown source={text(values, 'body_md')} level={3} /></div>}{text(values, 'external_url') && <p className="b2-wrap">{text(values, 'cta_label') || 'Link'}: {text(values, 'external_url')}</p>}</>} />
              : <section className="b2-editor-pane b2-empty" id="record-editor" tabIndex={-1}><h2>No record open</h2><p>Choose a record from the list to read or edit it{makers.length > 0 && ', or start a new draft'}.</p></section>}
            </div>
          </ResourceBoundary>
        </SectionTabs>
      </section>
      <AdminDialog open={homepage} kicker="Not available yet" title="Homepage introduction" onClose={() => setHomepage(false)}><div className="admin-form"><p>The homepage headline, introduction and campus blocks are built into the website. The database reserves a setting for the headline, but there is no approved way to save it from administration yet.</p><DetailList items={[{ label: 'Featured records', value: 'Set on each event with “Feature this event”.' }, { label: 'Page layouts', value: 'Structured content blocks are not available yet.' }]} />{!can(access, 'content.edit') && <p className="admin-help">Your role can read content only.</p>}<div className="admin-savebar"><Button data-initial-focus onClick={() => setHomepage(false)}>Close</Button></div></div></AdminDialog>
      {dialog}
    </AccessBoundary>
  </AdminShell>
}
function gateLabel(kind: string, values: RecordValues) { const tier = kind === 'community' ? tiers.find(item => item.value === values.affiliation_tier)?.label : text(values, 'category') || text(values, 'technical_domain'); return tier ? ` · ${tier}` : '' }
