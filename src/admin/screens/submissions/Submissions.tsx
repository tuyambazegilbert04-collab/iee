import { useMemo, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { can, canEnter } from '../../auth/access'
import type { AccessSnapshot } from '../../auth/access'
import { AdminDialog } from '../../components/AdminDialog'
import { OperationalLedger } from '../../components/Editorial'
import { FormField } from '../../components/Forms'
import { FormsNav } from '../../components/HubNav'
import { OperationForm } from '../../components/OperationForm'
import { DetailList, GuardNote, RecordStatus, RecordTable, TaskButton } from '../../components/Records'
import { AccessBoundary, Notification, Provenance, ResourceBoundary } from '../../components/States'
import { useResource } from '../../data/resource'
import type { CollectionAdapter } from '../../data/resource'
import { EXPORT_LIMIT, QUEUE_PAGE } from '../../services/submissions'
import type { OpenedSubmission, ReviewStatus, SubmissionFilter, SubmissionForm, SubmissionRow, SubmissionService } from '../../services/submissions'
import { AdminShell } from '../../shell/AdminShell'
import { Button } from '../../../components/ui'
import { day, moment } from '../attendance/rules'
import { useUnsavedGuard } from '../editorial/useUnsavedGuard'
import { purposeLabels } from '../forms/rules'
import { Review, ReviewHead } from './Review'
import { reviewLabels, reviewTones } from './rules'
const none: SubmissionFilter = { formId: '', status: '', search: '', offset: 0 }
const nothing: CollectionAdapter<OpenedSubmission> = { origin: 'live', load: async () => ({ status: 'unconfigured', data: [] }) }
const linkLabels = { attendance: 'Attendance record', registration: 'Event registration' }
export function Submissions({ access, service, basePath = '/admin', onSignOut, onVerify, home }: { access: AccessSnapshot; service: SubmissionService; basePath?: string; onSignOut?: () => Promise<void>; onVerify?: () => void; home: ReactNode }) {
  const entered = canEnter(access, 'forms'), allowed = entered && can(access, 'forms.manage'), scope = allowed && access.status === 'active' ? `${access.identity}:${access.role}:${access.aal}` : null
  const reader = can(access, 'contact.view_pii'), trusted = access.status === 'active' && access.permissions.includes('contact.view_pii'), exporter = can(access, 'exports.csv')
  const [draft, setDraft] = useState(none), [filter, setFilter] = useState(none), [selected, setSelected] = useState<SubmissionRow | null>(null), [notice, setNotice] = useState(''), [dirty, setDirty] = useState(false), [exporting, setExporting] = useState(false), [visit, setVisit] = useState(0)
  const forms = useResource(service.forms, scope), queue = useResource(useMemo(() => service.queue(filter), [service, filter]), scope), { resource } = queue
  // Opening a submission is recorded, so it is requested only for the one the officer chose.
  const selectedId = selected?.id, opened = useResource(useMemo(() => selectedId ? service.open(selectedId) : nothing, [service, selectedId]), reader && selected ? scope : null), detail = opened.resource.data[0]
  const { guard, dialog } = useUnsavedGuard(dirty, 'review'), pane = useRef<HTMLElement>(null), message = useRef<HTMLDivElement>(null), exported = useRef(false), opener = useRef<HTMLElement | null>(null)
  const row = resource.data.find(item => item.id === selectedId) ?? selected ?? undefined, total = resource.data[0]?.total ?? 0, filtered = filter.formId !== '' || filter.status !== '' || filter.search !== ''
  const formsReady = forms.resource.status === 'populated' || forms.resource.status === 'empty', received = forms.resource.data.reduce((sum, item) => sum + item.received, 0), waiting = forms.resource.data.reduce((sum, item) => sum + item.open, 0)
  const apply = (next: SubmissionFilter) => guard(() => { setNotice(''); setDirty(false); setSelected(null); setFilter(next) })
  const search = (event: FormEvent) => { event.preventDefault(); apply({ ...draft, offset: 0 }) }
  const choose = (next: SubmissionRow) => { if (next.id === selectedId) { pane.current?.focus(); return } opener.current = document.activeElement as HTMLElement; guard(() => { setNotice(''); setDirty(false); setSelected(next); requestAnimationFrame(() => { pane.current?.scrollIntoView({ block: 'nearest' }); pane.current?.focus({ preventScroll: true }) }) }) }
  const back = () => guard(() => { setDirty(false); setSelected(null); requestAnimationFrame(() => opener.current?.focus()) })
  const again = () => { setDirty(false); setVisit(value => value + 1); opened.reload(); queue.reload(); forms.reload() }
  const exportBlocked = !trusted ? 'Your role cannot export submissions' : !exporter ? 'Verify with your authenticator app first' : formsReady && !forms.resource.data.some(item => item.received) && 'No submissions to export yet', synthetic = service.forms.origin === 'synthetic'
  const page = Math.floor(filter.offset / QUEUE_PAGE) + 1, pages = Math.max(1, Math.ceil(total / QUEUE_PAGE))
  return <AdminShell access={access} basePath={basePath} onSignOut={onSignOut} page={{ title: 'Form submissions', crumbs: ['Forms & Submissions', 'Submissions'] }} subnav={<FormsNav basePath={basePath} current="submissions" />}
    introduction="Read and review what people send through branch forms. Personal details are shown only where your role and session allow it."
    tasks={allowed ? <><h2 className="admin-tasks__title">Submission actions</h2><ul><TaskButton title="Export submissions" hint="One form as a spreadsheet file" blocked={exportBlocked} onClick={() => { setNotice(''); setExporting(true) }} /></ul></> : <p>Form management permission is required.</p>}>
    <AccessBoundary access={access} hub="forms" action={home}>
      <div className="overview-context"><span>ADMIN-006</span><Provenance origin={service.forms.origin} /></div>
      {!allowed ? <section className="admin-state admin-boundary" role="status"><div><h2>You cannot open submissions</h2><p>Your role can read form definitions, but not what people sent. No submissions were requested.</p>{home}</div></section> : <>
        <OperationalLedger items={[{ label: 'Submissions', value: formsReady ? received : null, note: 'Across the forms you can reach' }, { label: 'Waiting for review', value: formsReady ? waiting : null, note: 'Received or under review' }, { label: 'Personal details', value: null, text: reader ? 'Available' : trusted ? 'Verify first' : 'Hidden', note: reader ? 'Emails masked in list. Each opened submission is recorded' : trusted ? 'Needs your authenticator app' : 'Not shown to your role' }, { label: 'Public forms', value: null, text: 'Not yet', note: 'The website cannot receive forms until Phase 5.4' }]} />
        <section className="admin-workspace" aria-label="Form submissions" tabIndex={-1}>
          {notice && <div ref={message} tabIndex={-1}><Notification kind="success" onDismiss={() => setNotice('')}>{notice}{synthetic && ' Synthetic preview: no institutional record was changed.'}</Notification></div>}
          <form className="admin-card b3-pick" role="search" aria-label="Filter submissions" onSubmit={search}>
            <div className="admin-field"><label htmlFor="queue-form">Form</label><select id="queue-form" value={draft.formId} onChange={event => setDraft({ ...draft, formId: event.target.value })}><option value="">All forms</option>{forms.resource.data.map(item => <option key={item.id} value={item.id}>{item.title} ({item.received})</option>)}</select></div>
            <div className="admin-field"><label htmlFor="queue-status">State</label><select id="queue-status" value={draft.status} onChange={event => setDraft({ ...draft, status: event.target.value as ReviewStatus | '' })}><option value="">All states</option>{Object.entries(reviewLabels).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></div>
            {reader && <div className="admin-field"><label htmlFor="queue-search">Name or email address</label><input id="queue-search" type="search" maxLength={120} autoComplete="off" value={draft.search} onChange={event => setDraft({ ...draft, search: event.target.value })} /></div>}
            <Button type="submit">Apply filters</Button>{(filtered || draft !== none) && <Button onClick={() => { setDraft(none); apply(none); document.getElementById('queue-form')?.focus() }}>Reset</Button>}
          </form>
          <div className="b3-queue" data-open={selected ? true : undefined}>
            <div className="admin-stack b3-queue__list"><ResourceBoundary status={resource.status} denial={resource.denial} retry={queue.reload} empty={filtered ? { title: 'No submissions match these filters', description: 'Reset the filters to see every submission available to you.' } : { title: 'No submissions yet', description: 'The website cannot receive forms until Phase 5.4. Until then, only check-ins recorded by officers appear here.' }}>
              <RecordTable caption="Form submissions" rows={resource.data} selectedId={selectedId} columns={[
                { key: 'form', label: 'Form', render: item => <><button type="button" className="admin-link b2-wrap" aria-current={item.id === selectedId || undefined} onClick={() => choose(item)}>{item.formTitle}<span className="sr-only">, received {moment(item.submittedAt)}</span></button><small>{purposeLabels[item.purpose]}{item.event && ` · ${item.event}`}</small></> },
                ...(reader ? [{ key: 'who', label: 'Submitter', render: (item: SubmissionRow) => item.redacted ? 'Erased' : <><span className="b2-wrap">{item.name}</span><small>{item.maskedEmail}</small></> }] : []),
                { key: 'state', label: 'State', render: item => <><RecordStatus tone={reviewTones[item.status]}>{reviewLabels[item.status]}</RecordStatus><small>{item.link ? linkLabels[item.link] : item.assigned === 'self' ? 'Assigned to you' : item.reviewer ? `Assigned to ${item.reviewer}` : 'Not assigned'}</small></> },
                { key: 'when', label: 'Received', render: item => <>{day(item.submittedAt)}<small>Kept until {day(item.keepUntil)}</small></> }]} />
              <nav className="b2-listbar" aria-label="Submission pages"><Button disabled={page <= 1} onClick={() => apply({ ...filter, offset: filter.offset - QUEUE_PAGE })}>Newer</Button><Button disabled={page >= pages} onClick={() => apply({ ...filter, offset: filter.offset + QUEUE_PAGE })}>Older</Button><span className="admin-help" role="status">{total.toLocaleString('en-GB')} {total === 1 ? 'submission' : 'submissions'} · page {page} of {pages}</span></nav>
            </ResourceBoundary></div>
            <section ref={pane} tabIndex={-1} className="b2-editor-pane b3-queue__detail" aria-labelledby={row && selected ? 'submission-title' : undefined} aria-label={selected ? undefined : 'Submission details'}>
              {selected && <div className="b3-queue__back"><Button onClick={back}>← Back to submissions</Button></div>}
              {!selected || !row ? <div className="b2-empty"><h2>No submission open</h2><p>{reader ? 'Choose one from the list. Opening it is recorded.' : 'Choose one from the list to see its state.'}</p></div> : <><ReviewHead row={row} opened={detail} />
                {!reader ? <><DetailList items={[{ label: 'Purpose', value: purposeLabels[row.purpose] }, ...(row.event ? [{ label: 'Event', value: row.event }] : []), { label: 'Received (Kigali time)', value: moment(row.submittedAt) }, { label: 'Kept until', value: day(row.keepUntil) }, { label: 'Reviewer', value: row.reviewer ?? 'Nobody' }]} /><GuardNote>{trusted ? 'Reading or reviewing a submission needs verified MFA in this session.' : 'Your role can follow the state of a submission, but not who sent it or what they wrote. Ask an Admin or Approver to read it.'}</GuardNote>{trusted && onVerify && <div><Button variant="pill-solid" onClick={() => guard(onVerify)}>Verify now</Button></div>}</>
                  : <ResourceBoundary status={opened.resource.status} denial={opened.resource.denial} retry={opened.reload}>{detail && scope && <Review key={`${detail.id}:${detail.revision}:${visit}`} service={service} scope={scope} row={row} opened={detail} basePath={basePath} onDirty={setDirty} onReload={again} onSaved={() => { again(); setNotice('Review saved.') }} />}</ResourceBoundary>}</>}
            </section>
          </div>
        </section>
        <AdminDialog open={exporting} kicker="Submission file" title="Export submissions" onClose={() => setExporting(false)} afterClose={() => { if (exported.current) { exported.current = false; message.current?.focus() } }}>{exporting && <ExportForm service={service} forms={forms.resource.data} initial={filter} onCancel={() => setExporting(false)} onDone={text => { exported.current = true; setNotice(text); setExporting(false) }} />}</AdminDialog>
        {dialog}</>}
    </AccessBoundary>
  </AdminShell>
}
function ExportForm({ service, forms, initial, onDone, onCancel }: { service: SubmissionService; forms: readonly SubmissionForm[]; initial: SubmissionFilter; onDone: (message: string) => void; onCancel: () => void }) {
  const choices = forms.filter(item => item.received > 0), [formId, setForm] = useState(choices.some(item => item.id === initial.formId) ? initial.formId : ''), [status, setStatus] = useState(initial.status), [sure, setSure] = useState(false), [checked, setChecked] = useState(false)
  return <OperationForm operation={service.exportForm} input={() => ({ formId, status })} submitLabel="Export" pendingLabel="Exporting…" onCancel={onCancel} onDone={rows => onDone(rows ? `Export completed: ${rows.toLocaleString('en-GB')} ${rows === 1 ? 'submission' : 'submissions'}.` : 'No submission matches this choice. No file was created.')}
    validate={() => { setChecked(true); return [...(formId ? [] : [{ fieldId: 'export-form', message: 'Choose a form.' }]), ...(sure ? [] : [{ fieldId: 'export-sure', message: 'Confirm that you will protect this file.' }])] }}>
    <FormField id="export-form" label="Form" required error={checked && !formId ? 'Choose a form.' : undefined}>{props => <select {...props} data-initial-focus value={formId} onChange={event => setForm(event.target.value)}><option value="">Choose…</option>{choices.map(item => <option key={item.id} value={item.id}>{item.title} ({item.received})</option>)}</select>}</FormField>
    <FormField id="export-status" label="State" required>{props => <select {...props} value={status} onChange={event => setStatus(event.target.value as ReviewStatus | '')}><option value="">All except quarantined spam</option>{Object.entries(reviewLabels).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select>}</FormField>
    <GuardNote><strong>Personal data:</strong> the file holds names, email addresses and answers, and the export is recorded against your account. Private notes and erased submissions are left out. One file holds at most {EXPORT_LIMIT.toLocaleString('en-GB')} rows.</GuardNote>
    <label className="admin-check"><input id="export-sure" type="checkbox" aria-invalid={checked && !sure} checked={sure} onChange={event => setSure(event.target.checked)} /><span>I will use this file for branch work only and will not keep it on shared devices.</span></label>
  </OperationForm>
}
