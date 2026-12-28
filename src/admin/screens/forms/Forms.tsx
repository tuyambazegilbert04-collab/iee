import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { can, canEnter } from '../../auth/access'
import type { AccessSnapshot } from '../../auth/access'
import { ActionMenu } from '../../components/ActionMenu'
import { AdminDialog } from '../../components/AdminDialog'
import { OperationalLedger } from '../../components/Editorial'
import { ErrorSummary, FormField } from '../../components/Forms'
import { DetailList, GuardNote, RecordStatus, RecordTable, TaskButton } from '../../components/Records'
import { FormsNav } from '../../components/HubNav'
import { ListFilter } from '../../components/ListFilter'
import { SectionTabs } from '../../components/SectionTabs'
import { AccessBoundary, Notification, Provenance, ResourceBoundary } from '../../components/States'
import type { FormAction, FormPurpose, FormService, FormSettings, FormStatus, StaffForm } from '../../services/forms'
import { AdminShell } from '../../shell/AdminShell'
import { Button } from '../../../components/ui'
import { slugFrom } from '../editorial/fields'
import { CharCount } from '../editorial/FieldGrid'
import { useRecordAddress } from '../editorial/useRecordAddress'
import { useUnsavedGuard } from '../editorial/useUnsavedGuard'
import { Builder } from './Builder'
import type { Pane } from './Builder'
import { FormPreview } from './FormPreview'
import { formStatusLabels, formStatusTones, LIMITS, purposeLabels, sameQuestions, schemaProblems, settingsProblems } from './rules'
import type { FormProblem } from './rules'
import { startFrom, suggestedNotice, templates } from './templates'
import type { FormTemplate } from './templates'
import { settingsOf, useFormWorkspace } from './useFormWorkspace'
const day = (value: string) => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Kigali' })
const changed = (form: StaffForm) => form.publishedSchema !== null && !sameQuestions(form.schema, form.publishedSchema)
const versionText = (form: StaffForm) => form.publishedVersion === null ? 'Never published' : `Version ${form.publishedVersion}${changed(form) ? ' · question changes not published' : ''}`
const actions: Record<FormAction, { button: string; title: string; text: string; done: string }> = {
  close: { button: 'Close to responses', title: 'Close this form?', text: 'The form stops accepting responses. Existing responses are kept and it can be reopened.', done: 'closed' },
  reopen: { button: 'Reopen', title: 'Reopen this form?', text: 'The published version accepts responses again, within its response window.', done: 'reopened' },
  archive: { button: 'Archive', title: 'Archive this form?', text: 'The form leaves active use and cannot be edited. Versions and responses are kept until their retention period ends.', done: 'archived' },
  restore: { button: 'Restore', title: 'Restore this form?', text: 'A form that was published returns as closed. A form that was never published returns as a draft.', done: 'restored' },
}
export function Forms({ access, service, recordId, basePath = '/admin', onSignOut, onVerify, home }: { access: AccessSnapshot; service: FormService; recordId?: string; basePath?: string; onSignOut?: () => Promise<void>; onVerify?: () => void; home: ReactNode }) {
  const allowed = canEnter(access, 'forms'), scope = allowed && access.status === 'active' ? `${access.identity}:${access.role}:${access.aal}` : null
  const workspace = useFormWorkspace(service, scope), { resource, form, current, dirty, isNew, pending, settling, failure } = workspace
  const [tab, setTab] = useState('directory'), [pane, setPane] = useState<Pane>('canvas'), [question, setQuestion] = useState<string | null>('full_name'), [problems, setProblems] = useState<readonly FormProblem[]>([]), [attempt, setAttempt] = useState(0), [notice, setNotice] = useState(''), [note, setNote] = useState('')
  const [preview, setPreview] = useState<StaffForm | 'draft' | null>(null), [shownPreview, setShownPreview] = useState<StaffForm | 'draft'>('draft'), [publishing, setPublishing] = useState(false), [privacy, setPrivacy] = useState(''), [asking, setAsking] = useState<{ form: StaffForm; action: FormAction } | null>(null), [asked, setAsked] = useState<{ form: StaffForm; action: FormAction } | null>(null)
  const [query, setQuery] = useState(''), [state, setState] = useState<FormStatus | ''>(''), search = query.trim().toLowerCase()
  const shown = resource.data.filter(item => (!state || item.status === state) && (!search || `${item.title} ${item.slug}`.toLowerCase().includes(search)))
  const { guard, dialog } = useUnsavedGuard(dirty, 'form')
  const ready = resource.status === 'populated' || resource.status === 'empty', synthetic = service.forms.origin === 'synthetic', manages = can(access, 'forms.manage'), publisher = manages && can(access, 'content.publish'), mayPublish = access.status === 'active' && access.permissions.includes('content.publish')
  const status = form?.status ?? 'draft', readOnly = !manages || (form !== null && !form.editable) || status === 'archived' || !service.saveDraft.available, locked = readOnly || pending || settling
  // Settings of a published form apply at once, so they need the same authority as publishing.
  const live = form !== null && form.publishedVersion !== null, settingsLocked = locked || (live && !publisher)
  const flagged = useMemo(() => new Map(problems.flatMap(item => item.target.fieldId ? [[item.target.fieldId, item.message] as const] : [])), [problems])
  const go = (next: string) => { setTab(next); requestAnimationFrame(() => document.getElementById('form-title')?.focus({ preventScroll: true })) }
  const reset = () => { setNotice(''); setNote(''); setProblems([]); setPane('canvas'); setQuestion('full_name') }
  const show = (next: StaffForm) => { reset(); workspace.open(next); go('builder') }
  const address = useRecordAddress({ addressed: recordId, selected: workspace.selectedId, isNew, ready, exists: resource.data.some(item => item.id === recordId), path: id => `${basePath}/forms${id ? `/${id}/edit` : ''}`, show: id => show(resource.data.find(item => item.id === id)!), close: () => { workspace.close(); setTab('directory') } })
  const open = (next: StaffForm) => { const act = () => { show(next); address.go(next.id) }; if (next.id === workspace.selectedId) go('builder'); else guard(act) }
  const use = (template: FormTemplate) => guard(() => {
    const start = startFrom(template), taken = new Set(resource.data.map(item => item.slug)); let slug = start.settings.slug
    for (let n = 2; taken.has(slug); n++) slug = `${start.settings.slug}-${n}`
    reset(); workspace.create({ ...start, settings: { ...start.settings, slug } }); go('builder'); address.go()
  })
  const settings = (changes: Partial<FormSettings>) => { if (current) workspace.change({ settings: { ...current.settings, ...changes } }) }
  const rename = (title: string) => { if (current) settings({ title, ...(isNew && current.settings.slug === slugFrom(current.settings.title) ? { slug: slugFrom(title) } : {}) }) }
  const check = () => { const found = current ? [...settingsProblems(current.settings), ...schemaProblems(current.schema)] : []; setProblems(found); setAttempt(n => n + 1); return !found.length }
  const reach = ({ target }: FormProblem) => { if (target.tab !== 'details') setTab(target.tab); if (target.fieldId) { setQuestion(target.fieldId); setPane('props') } else if (target.tab === 'builder') setPane('canvas'); requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(target.elementId)?.focus())) }
  const save = async () => { workspace.clearFailure(); setNote(''); if (!current || !check()) return; if (await workspace.save()) { setNotice(`“${current.settings.title.trim()}” saved.${live ? ' Question changes stay private until you publish a new version.' : ' It is a private draft.'}`) } else setAttempt(n => n + 1) }
  const startPublish = () => { workspace.clearFailure(); if (!form || !current || !check()) return; setPrivacy(form.privacyNotice ?? suggestedNotice(form.purpose, form.retentionDays)); setPublishing(true) }
  const noticeLength = [...privacy.trim()].length, noticeProblem = noticeLength < LIMITS.notice[0] || noticeLength > LIMITS.notice[1] ? 'Privacy notice: use 20 to 1,000 characters.' : ''
  const publish = async () => { if (noticeProblem || !form) { setAttempt(n => n + 1); return } if (await workspace.publish(privacy.trim())) { setPublishing(false); setNotice(`“${form.title}” version ${(form.publishedVersion ?? 0) + 1} published.`) } else setAttempt(n => n + 1) }
  const ask = (target: StaffForm, action: FormAction) => { workspace.clearFailure(); const next = { form: target, action }; setAsked(next); setAsking(next) }
  const apply = async () => { if (!asked) return; if (await workspace.setStatus(asked.form, asked.action)) { setAsking(null); setNotice(`“${asked.form.title}” ${actions[asked.action].done}.`) } else setAttempt(n => n + 1) }
  const showPreview = (target: StaffForm | 'draft') => { setShownPreview(target); setPreview(target) }
  const previewed = shownPreview === 'draft' ? current : { settings: settingsOf(shownPreview), schema: shownPreview.schema }
  const statusActions = (target: StaffForm): FormAction[] => target.status === 'archived' ? ['restore'] : [...(target.status === 'published' ? ['close' as const] : target.status === 'closed' ? ['reopen' as const] : []), 'archive']
  const failed = failure ? [{ message: failure.message }] : [], openId = workspace.selectedId
  const ended = asked?.form.closesAt && Date.parse(`${asked.form.closesAt}:00+02:00`)
  const guide = readOnly ? !manages ? 'Your role can read forms but cannot change them.' : status === 'archived' ? 'This form is archived. An Admin or Approver can restore it.' : 'This form is read-only. You can edit forms you created or were assigned.'
    : live ? publisher ? 'Published questions never change. Your edits stay in a draft until you publish the next version, but settings such as the title and response window apply as soon as you save.' : 'You can prepare question changes. Settings and publication need an Admin or Approver with verified MFA.'
      : publisher ? 'Save the draft, then publish it with a privacy notice.' : mayPublish ? 'You can edit and save this draft. Verify MFA for this session to publish it.' : 'You can edit and save this draft. An Admin or Approver publishes it.'
  const header = current && <section className="admin-card b2-formhead" aria-label="Open form"><div className="b2-editor-head"><div><p className="admin-kicker">{purposeLabels[current.settings.purpose]}</p><h2>{current.settings.title || 'Untitled form'}</h2></div><div className="b2-badges"><RecordStatus tone={formStatusTones[status]}>{isNew ? 'Not saved yet' : formStatusLabels[status]}</RecordStatus>{form && <span className="b2-time-pill">{versionText(form)}</span>}</div></div>
    <GuardNote>{guide}{!publisher && mayPublish && onVerify && <> <Button size="compact" onClick={() => guard(onVerify)}>Verify MFA</Button></>}</GuardNote>
    {problems.length > 0 && <Problems key={attempt} problems={problems} onReach={reach} />}
    {!publishing && !asking && <ErrorSummary title="Not saved" errors={failed.map(item => ({ message: `${item.message}${dirty ? ' Your changes are still here.' : ''}` }))} focusKey={attempt} />}
    {!publishing && !asking && failure?.kind === 'conflict' && form && <Button onClick={() => { workspace.discard(); workspace.reload() }}>Discard my changes and load the current version</Button>}
    <div className="admin-pair"><FormField id="form-title" label="Form title" required>{props => <input {...props} value={current.settings.title} readOnly={settingsLocked} onChange={event => rename(event.target.value)} />}</FormField>
      <FormField id="form-slug" label="Web address name" required help={live ? 'Fixed after the first publication.' : 'Lowercase letters, numbers and single hyphens. Fixed after the first publication.'}>{props => <input {...props} spellCheck={false} autoCapitalize="none" value={current.settings.slug} readOnly={settingsLocked || live} onChange={event => settings({ slug: event.target.value })} />}</FormField></div>
    <div className="b2-actionbar"><span className="admin-help" role="status">{pending ? 'Saving…' : settling ? 'Saved. Loading the current form…' : dirty ? 'Unsaved changes' : isNew ? 'Not saved yet' : 'No unsaved changes'}{publisher && !readOnly && (dirty || isNew) && ' · Save the draft before publishing'}</span>
      {!readOnly && <Button variant="pill-solid" disabled={locked || (!dirty && !isNew)} onClick={() => void save()}>Save draft</Button>}{publisher && !readOnly && <Button disabled={locked || dirty || isNew || !service.publish.available} onClick={startPublish}>Publish version…</Button>}
      <Button onClick={() => showPreview('draft')}>Preview</Button>{(dirty || isNew) && <Button disabled={pending} onClick={() => { setProblems([]); setNote(''); workspace.discard(); if (isNew) setTab('directory') }}>{isNew ? 'Cancel' : 'Discard changes'}</Button>}</div>
  </section>
  const none = <section className="admin-card b2-empty"><h3>No form open</h3><p>Open a form from the list, or start from a template.</p><Button onClick={() => setTab('directory')}>See forms and templates</Button></section>
  const text = (key: 'opensAt' | 'closesAt' | 'maxSubmissions' | 'retentionDays', id: string, label: string, type: string, help: string, required = false) => current && <FormField id={id} label={label} help={help} required={required} error={problems.find(item => item.target.elementId === id)?.message}>{props => <input {...props} type={type} value={current.settings[key]} readOnly={settingsLocked} onChange={event => settings({ [key]: event.target.value })} />}</FormField>
  return <AdminShell access={access} basePath={basePath} onSignOut={onSignOut} page={{ title: 'Form creation center', crumbs: ['Forms & Submissions', 'Forms'] }}
    subnav={<FormsNav basePath={basePath} current="forms" />}
    introduction="Build, preview and publish institutional forms. Every form identifies its participant and keeps answers for a set period."
    tasks={allowed ? <><h2 className="admin-tasks__title">Form actions</h2><ul><TaskButton title="Start from a template" hint="Ten approved starting points" blocked={!manages && 'Your role can read forms only'} onClick={() => { setTab('directory'); requestAnimationFrame(() => document.getElementById('form-templates')?.focus()) }} /><TaskButton title="Continue the open form" hint={current ? current.settings.title || 'Untitled form' : ''} blocked={!current && 'No form is open'} onClick={() => go('builder')} /><TaskButton title="Preview the open form" hint="Try its conditions" blocked={!current && 'No form is open'} onClick={() => showPreview('draft')} /></ul></> : <p>Form permission is required.</p>}>
    <AccessBoundary access={access} hub="forms" action={home}>
      <div className="overview-context"><span>ADMIN-005</span><Provenance origin={service.forms.origin} /></div>
      <OperationalLedger items={[{ label: 'Forms', value: ready ? resource.data.length : null, note: ready ? `${resource.data.filter(item => item.status === 'draft').length} never published` : 'Records unavailable' }, { label: 'Published', value: ready ? resource.data.filter(item => item.status === 'published').length : null, note: ready ? `${resource.data.filter(changed).length} with unpublished changes` : 'Records unavailable' }, { label: 'Closed', value: ready ? resource.data.filter(item => item.status === 'closed').length : null, note: 'Not accepting responses' }, { label: 'Templates', value: templates.length, note: 'Built into this screen' }]} />
      <section className="admin-workspace" aria-label="Forms" tabIndex={-1}>
        {notice && <Notification kind="success" onDismiss={() => setNotice('')}>{notice}{synthetic && ' Synthetic preview: no institutional record was changed.'}</Notification>}
        {address.missing && <div className="admin-callout" role="alert"><strong>This form cannot be opened</strong><p>The address does not match a form available to you. Choose one from the list.</p></div>}
        <div className="admin-callout" role="note"><strong>Participants cannot open these forms online yet</strong><p>The public website has no form page. You can build and publish forms now, link one to an event, and the published version is ready when that page is added. Responses will appear on the Submissions screen.</p></div>
        <SectionTabs label="Form areas" selected={tab} onSelect={setTab} tabs={[{ id: 'directory', label: 'Forms and templates', count: ready ? String(resource.data.length) : undefined }, { id: 'builder', label: 'Builder', count: current ? String(current.schema.fields.length) : undefined }, { id: 'settings', label: 'Settings and versions' }]}>
          <ResourceBoundary status={resource.status === 'empty' ? 'populated' : resource.status} denial={resource.denial} retry={workspace.reload}>
            {tab === 'directory' ? <div className="admin-stack b2-directory">
              {resource.data.length > 0 && <ListFilter label="Filter forms" searchId="form-search" searchLabel="Search title or web address" query={query} onQuery={setQuery} shown={shown.length} total={resource.data.length} choices={[{ id: 'form-state', label: 'State', all: 'All states', value: state, options: formStatusLabels, onChange: value => setState(value as FormStatus | '') }]} />}
              {shown.length ? <RecordTable caption="Forms" rows={shown} selectedId={openId} columns={[
                { key: 'title', label: 'Form', render: row => <><button type="button" className="admin-link" onClick={() => open(row)}>{row.title}</button><small>{purposeLabels[row.purpose]} · {row.schema.fields.length} questions{row.visibility === 'unlisted' && ' · Unlisted'}</small></> },
                { key: 'state', label: 'State', render: row => <><RecordStatus tone={formStatusTones[row.status]}>{formStatusLabels[row.status]}</RecordStatus><small>{versionText(row)}</small></> },
                { key: 'updated', label: 'Last saved', render: row => day(row.updatedAt) }]}
                actions={row => <ActionMenu label="Actions" accessibleLabel={`Actions for ${row.title}`} actions={[{ label: 'Open', onSelect: () => open(row) }, { label: 'Preview', onSelect: () => showPreview(row) }, ...(row.editable && publisher && service.setStatus.available ? statusActions(row).map(action => ({ label: `${actions[action].button}…`, danger: action === 'archive', disabled: dirty && row.id === openId, onSelect: () => ask(row, action) })) : [])]} />} />
                : <section className="admin-card b2-empty"><h3>{resource.data.length ? 'No forms match these filters' : 'No forms yet'}</h3><p>{resource.data.length ? 'Reset the filters to see every form.' : manages ? 'Choose a template below to build the first one. Nothing is stored until you save it.' : 'Forms appear here once an officer creates them.'}</p></section>}
              {!publisher && manages && <p className="admin-help">Publishing, closing and archiving need an Admin or Approver with verified MFA.</p>}
              <section aria-labelledby="form-templates"><h2 id="form-templates" tabIndex={-1} className="b2-subhead">Start from a template</h2><p className="admin-help">Each template begins with a full name and an email address, and can be changed freely.</p><div className="b2-template-grid">{templates.map(template => <article key={template.purpose} className="b2-template-card"><div><p className="admin-kicker">{template.group}</p><h3>{purposeLabels[template.purpose]}</h3><p>{template.summary} Answers kept {template.retentionDays} days.</p></div><Button disabled={!manages || !service.saveDraft.available || !ready} aria-label={`Use template: ${purposeLabels[template.purpose]}`} onClick={() => use(template)}>Use template</Button></article>)}</div></section>
            </div> : !current ? none : <div className="admin-stack">{header}
              {tab === 'builder' ? <><p className="b2-note-line" role="status" aria-live="polite">{note}</p><Builder schema={current.schema} locked={locked} selectedId={question} pane={pane} problems={flagged} onSelect={setQuestion} onPane={setPane} onChange={schema => { workspace.change({ schema }); if (problems.length) setProblems([]) }} onNote={setNote} /></>
                : <div className="admin-settings b2-settings"><section className="admin-card b2-panel" aria-labelledby="form-settings-title"><h3 id="form-settings-title">Responses and retention</h3>
                  {live && <p className="admin-help">{settingsLocked && !readOnly ? 'These settings belong to a published form. An Admin or Approver with verified MFA can change them.' : 'Saving applies these settings to the published form at once.'}</p>}
                  <div className="admin-form"><FormField id="form-purpose" label="Purpose" required help="Fixed after the first publication.">{props => <select {...props} disabled={settingsLocked || live} value={current.settings.purpose} onChange={event => settings({ purpose: event.target.value as FormPurpose })}>{Object.entries(purposeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>}</FormField>
                    <FormField id="form-description" label="Description" help="Internal and public introduction, up to 1,000 characters." error={problems.find(item => item.target.elementId === 'form-description')?.message}>{props => <textarea {...props} rows={3} value={current.settings.description} readOnly={settingsLocked} onChange={event => settings({ description: event.target.value })} />}</FormField>
                    <div className="admin-pair">{text('opensAt', 'form-opens', 'Opens (Africa/Kigali)', 'datetime-local', 'Leave empty to open on publication.')}{text('closesAt', 'form-closes', 'Closes (Africa/Kigali)', 'datetime-local', 'Leave empty to keep it open.')}
                      {text('maxSubmissions', 'form-maximum', 'Maximum submissions', 'number', 'Leave empty for no limit.')}<FormField id="form-policy" label="Responses per email address" required>{props => <select {...props} disabled={settingsLocked} value={current.settings.duplicatePolicy} onChange={event => settings({ duplicatePolicy: event.target.value as FormSettings['duplicatePolicy'] })}><option value="one_per_email">One response</option><option value="allow_multiple">Several responses</option></select>}</FormField>
                      {text('retentionDays', 'form-retention', 'Keep personal data for (days)', 'number', 'From 30 to 3,650 days.', true)}<FormField id="form-visibility" label="Link visibility" required help="Unlisted forms need a private link. Creating that link is not available yet.">{props => <select {...props} disabled={settingsLocked} value={current.settings.visibility} onChange={event => settings({ visibility: event.target.value as FormSettings['visibility'] })}><option value="public">Public address</option><option value="unlisted">Unlisted</option></select>}</FormField></div></div></section>
                  <div className="admin-stack"><section className="admin-context admin-card" aria-label="Published version"><h2>Published version</h2>{form?.publishedVersion ? <><DetailList items={[{ label: 'Version', value: `${form.publishedVersion}${changed(form) ? ' · the draft has question changes' : ' · matches the draft'}` }, { label: 'Published', value: form.versionPublishedAt ? day(form.versionPublishedAt) : '—' }, { label: 'Privacy notice', value: form.privacyNotice ?? '—' }]} /><p className="admin-help">Each version keeps its exact questions and privacy notice. Opening earlier versions is not available yet.</p></> : <p className="admin-help">Not published yet. Publishing stores a fixed copy of the questions together with the privacy notice participants see.</p>}</section>
                    {form && publisher && form.editable && <section className="admin-context admin-card" aria-label="Form state"><h2>Form state</h2>{statusActions(form).map(action => <div key={action}><Button className={action === 'archive' ? 'admin-danger' : undefined} disabled={pending || settling || dirty || !service.setStatus.available} onClick={() => ask(form, action)}>{actions[action].button}…</Button></div>)}{dirty && <p className="admin-help">Save or discard your changes first.</p>}</section>}</div></div>}
            </div>}
          </ResourceBoundary>
        </SectionTabs>
      </section>
      <AdminDialog open={preview !== null} kicker="Preview · answers are not sent or stored" title={previewed?.settings.title || 'Form preview'} className="b2-dialog--wide" onClose={() => setPreview(null)}>{previewed && <div className="admin-form">{previewed.settings.description && <p>{previewed.settings.description}</p>}<FormPreview key={preview ? 'open' : 'closed'} schema={previewed.schema} /><div className="admin-savebar"><Button disabled>Submit (preview only)</Button><Button data-initial-focus onClick={() => setPreview(null)}>Close preview</Button></div></div>}</AdminDialog>
      <AdminDialog open={publishing} kicker="Confirm publication" title={`Publish version ${(form?.publishedVersion ?? 0) + 1}?`} onClose={() => setPublishing(false)}>{form && <div className="admin-form">
        <ErrorSummary title="Not published" errors={failure ? failed : noticeProblem && attempt ? [{ fieldId: 'form-notice', message: noticeProblem }] : []} focusKey={attempt} />
        <DetailList items={[{ label: 'Form', value: form.title }, { label: 'Questions', value: String(form.schema.fields.length) }, { label: 'Personal data kept for', value: `${form.retentionDays} days` }]} />
        <p>This version’s questions and privacy notice cannot be changed afterwards. Later edits need a new version.{form.status === 'closed' && ' Publishing also reopens the form.'}</p>
        <div><FormField id="form-notice" label="Privacy notice" required help="Shown to participants. Check that it says why details are collected and how long they are kept.">{props => <textarea {...props} rows={6} value={privacy} onChange={event => setPrivacy(event.target.value)} />}</FormField><CharCount value={privacy} min={LIMITS.notice[0]} max={LIMITS.notice[1]} /></div>
        {!privacy.includes(Number(form.retentionDays).toLocaleString('en-GB')) && !privacy.includes(form.retentionDays) && <GuardNote>This notice does not mention the {form.retentionDays}-day retention period saved with the form.</GuardNote>}
        <div className="admin-savebar"><Button variant="pill-solid" disabled={pending} onClick={() => void publish()}>{pending ? 'Publishing…' : 'Publish now'}</Button><Button data-initial-focus onClick={() => setPublishing(false)}>Cancel</Button></div></div>}</AdminDialog>
      <AdminDialog open={asking !== null} kicker="Confirm change" title={asked ? actions[asked.action].title : ''} onClose={() => setAsking(null)}>{asked && <div className="admin-form"><ErrorSummary title="The change was not saved" errors={failed} focusKey={attempt} /><DetailList items={[{ label: 'Form', value: asked.form.title }]} /><p>{actions[asked.action].text}</p>{asked.action === 'reopen' && ended && <p className="admin-help">Its closing time is {asked.form.closesAt.replace('T', ', ')} (Africa/Kigali).</p>}<div className="admin-savebar"><Button variant="pill-solid" disabled={pending} onClick={() => void apply()}>{pending ? 'Saving…' : actions[asked.action].button}</Button><Button data-initial-focus onClick={() => setAsking(null)}>Cancel</Button></div></div>}</AdminDialog>
      {dialog}
    </AccessBoundary>
  </AdminShell>
}
/** Problems can sit behind another tab or question, so each entry opens the right place first. */
function Problems({ problems, onReach }: { problems: readonly FormProblem[]; onReach: (problem: FormProblem) => void }) {
  return <div className="admin-error-summary" role="alert" tabIndex={-1} ref={element => element?.focus()}><strong>Check this form</strong><ul>{problems.map(problem => <li key={problem.target.elementId + problem.message}><button type="button" className="b2-problem" onClick={() => onReach(problem)}>{problem.message}</button></li>)}</ul></div>
}
