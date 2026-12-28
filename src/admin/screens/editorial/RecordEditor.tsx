import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { AccessSnapshot } from '../../auth/access'
import { AdminDialog } from '../../components/AdminDialog'
import { ErrorSummary, FormField } from '../../components/Forms'
import { DetailList, GuardNote, RecordStatus } from '../../components/Records'
import { unconfiguredAdapter, useResource } from '../../data/resource'
import type { PublicationStatus, RecordKind, RecordService, RecordValues } from '../../services/records'
import { Button } from '../../../components/ui'
import { CharCount, FieldGrid } from './FieldGrid'
import { History } from './History'
import { slugFrom, text } from './fields'
import type { FieldErrors, FieldSpec } from './fields'
import { keepsRevisions, lifecycle, moment, roleName, statusLabels, statusTones, transitionTarget } from './lifecycle'
import type { Transition } from './lifecycle'
import type { Workspace } from './useRecordWorkspace'
export interface KindSpec {
  kind: RecordKind; singular: string; /** Field shown as the record's name. */ titleKey: string; fields: readonly FieldSpec[]; initial: RecordValues
  /** Checks that go beyond single fields. `target` is the state being saved. */
  rules?: (values: RecordValues, target: PublicationStatus) => { fieldId: string; message: string }[]
}
const words: Record<Transition, { button: string; done: string }> = {
  save: { button: 'Save draft', done: 'saved' }, submit: { button: 'Submit for review', done: 'submitted for review' }, approve: { button: 'Approve', done: 'approved. It is not public until it is published' },
  publish: { button: 'Publish…', done: 'published' }, update: { button: 'Save published changes…', done: 'updated. The published record has changed' }, withdraw: { button: 'Return to draft', done: 'returned to draft' }, return: { button: 'Return to draft…', done: 'returned to draft' }, archive: { button: 'Archive…', done: 'archived' },
}
const confirmed = new Set<Transition>(['publish', 'update', 'return', 'archive'])
const websiteNote = (publicSite: boolean) => publicSite ? 'Visitors see it on the public website the next time they load the page.' : 'The public website still shows its built-in pages, so visitors will not see it there yet. The public data service returns it immediately.'
const history = (kind: RecordKind) => keepsRevisions(kind) ? 'A revision snapshot is stored.' : 'The change is recorded in the audit log. This record type keeps no revision snapshots.'
interface EditorProps {
  service: RecordService; access: AccessSnapshot; workspace: Workspace; spec: KindSpec; onVerify?: () => void; onDone: (message: string) => void; errorsFor: (values: RecordValues, target: PublicationStatus) => FieldErrors
  /** Guidance placed directly below a field. */ after?: Readonly<Record<string, ReactNode>>; aside?: ReactNode; badges?: ReactNode
  preview: ReactNode; publishDetails: readonly { label: string; value: ReactNode }[]; publishWarning?: ReactNode
}
/** Fields, checks, publication actions and confirmations for one record. Used by the website and event screens. */
export function RecordEditor({ service, access, workspace, spec, onVerify, onDone, errorsFor, after, aside, badges, preview, publishDetails, publishWarning }: EditorProps) {
  const { record, values, dirty, pending, settling, failure, isNew } = workspace, { publicSite } = service, website = websiteNote(publicSite)
  const [errors, setErrors] = useState<FieldErrors>([]), [attempt, setAttempt] = useState(0), [asking, setAsking] = useState<Transition | null>(null), [shown, setShown] = useState<Transition>('publish'), [previewing, setPreviewing] = useState(false), [reason, setReason] = useState(''), [reasonError, setReasonError] = useState(''), [reviewing, setReviewing] = useState(false)
  // Reloaded for each stored revision, so a version or reason appears as soon as it is saved.
  const savedId = record?.id, savedKind = record?.kind, revision = record?.revision
  const source = useMemo(() => ({ revision, adapter: savedId && savedKind ? service.history(savedKind, savedId) : unconfiguredAdapter }), [service, savedKind, savedId, revision])
  const { resource: past, reload: retry } = useResource(source.adapter, savedId ? `${savedId}` : null)
  if (!values) return null
  const state = lifecycle(access, spec.kind, record), locked = state.locked || pending || settling || !workspace.available, status = record?.status ?? 'draft', title = text(values, spec.titleKey) || `New ${spec.singular}`
  const run = async (transition: Transition) => { if (await workspace.commit(transition, transition === 'return' ? reason.trim() : undefined)) { setAsking(null); setErrors([]); onDone(`“${title}” ${words[transition].done}.`) } else setAttempt(n => n + 1) }
  const confirm = () => { const length = [...reason.trim()].length; if (shown === 'return' && (length < 5 || length > 500)) { setReasonError('Reason: use 5 to 500 characters.'); setAttempt(n => n + 1) } else { setReasonError(''); void run(shown) } }
  const start = (transition: Transition) => {
    workspace.clearFailure(); setReason(''); setReasonError('')
    const stateOnly = transition === 'withdraw' || transition === 'return' || transition === 'archive'
    const found = stateOnly ? [] : errorsFor(values, transition === 'save' ? status : transitionTarget[transition])
    setErrors(found); setAttempt(n => n + 1)
    if (found.length) return
    if (confirmed.has(transition)) { setShown(transition); setAsking(transition) } else void run(transition)
  }
  // A new record's web address follows its title until the officer edits the address.
  const change = (key: string, value: string | boolean) => { const follows = isNew && key === spec.titleKey && 'slug' in values && text(values, 'slug') === slugFrom(text(values, spec.titleKey)); workspace.change(follows ? { [key]: value, slug: slugFrom(String(value)) } : { [key]: value }) }
  const label = (transition: Transition) => transition === 'save' ? status === 'draft' ? 'Save draft' : 'Save changes' : words[transition].button
  const blocked = (transition: Transition) => pending || settling || !workspace.available || (dirty && ['withdraw', 'return', 'archive'].includes(transition)) || (transition === 'save' && !dirty && !isNew)
  const failed = failure ? [{ message: `${failure.message}${dirty ? ' Your changes are still here.' : ''}` }] : []
  const reload = failure?.kind === 'conflict' && record && <Button onClick={() => { setAsking(null); workspace.discard(); workspace.reload() }}>Discard my changes and load the current version</Button>
  const hasDelayed = dirty && state.actions.some(action => ['withdraw', 'return', 'archive'].includes(action))
  const returned = status === 'draft' ? past.data.find(item => item.type === 'returned') : undefined
  return <section className="b2-editor-pane" aria-labelledby="record-editor-title" tabIndex={-1} id="record-editor">
    <header className="b2-editor-head"><div><p className="admin-kicker">{isNew ? `New ${spec.singular}` : spec.singular}</p><h2 id="record-editor-title">{title}</h2></div><div className="b2-badges"><RecordStatus tone={statusTones[status]}>{isNew ? 'Not saved yet' : statusLabels[status]}</RecordStatus>{badges}</div></header>
    <GuardNote>{state.notice}{state.needsMfa && onVerify && <> <Button size="compact" onClick={onVerify}>Verify MFA</Button></>}</GuardNote>
    {returned && <div className="b2-note"><h3>Returned to draft</h3><p className="b2-reason">{returned.reason}</p><p className="admin-help">{moment(returned.at)}{returned.role && ` · ${roleName(returned.role)}`}</p></div>}
    <form className="admin-form" noValidate onSubmit={event => { event.preventDefault(); if (!state.locked && state.actions.includes('save') && !blocked('save')) start('save') }} aria-busy={pending}>
      <ErrorSummary title="Check these fields" errors={errors} focusKey={attempt} />
      {!asking && <ErrorSummary title="Not saved" errors={failed} focusKey={attempt} />}{!asking && reload}
      <FieldGrid specs={spec.fields} values={values} errors={errors} locked={locked} after={after} onChange={(key, value) => { change(key, value); setErrors(current => current.filter(error => error.fieldId !== `record-${key}`)) }} />
      {aside}
      <p className="admin-help">{keepsRevisions(spec.kind) ? 'A revision snapshot is stored whenever this record is approved, published, updated while public or archived. Draft saves are not snapshotted.' : 'Changes to this record type are recorded in the audit log only. No revision snapshots are kept.'}</p>
      <div className="b2-actionbar"><span className="admin-help" role="status">{pending ? 'Saving…' : settling ? 'Saved. Loading the current record…' : dirty ? 'Unsaved changes' : isNew ? 'Not saved yet' : 'No unsaved changes'}{hasDelayed && ' · Save or discard your changes before changing the state'}</span>
        {state.actions.map((action, i) => <Button key={action} type="button" variant={i === 0 && action !== 'return' ? 'pill-solid' : 'pill-outline'} className={action === 'archive' ? 'admin-danger' : undefined} disabled={blocked(action)} onClick={() => start(action)}>{label(action)}</Button>)}
        <Button onClick={() => setPreviewing(true)}>Preview</Button>{record && <Button onClick={() => setReviewing(true)}>History</Button>}{(dirty || isNew) && <Button disabled={pending} onClick={() => { setErrors([]); workspace.discard() }}>{isNew ? 'Cancel' : 'Discard changes'}</Button>}</div>
    </form>
    <AdminDialog open={asking !== null} kicker={shown === 'publish' || shown === 'update' ? 'Confirm publication' : 'Confirm change'} title={{ publish: `Publish this ${spec.singular}?`, update: 'Save changes to the published record?', return: `Return this ${spec.singular} to draft?`, archive: `Archive this ${spec.singular}?` }[shown as 'publish'] ?? ''} onClose={() => setAsking(null)}><div className="admin-form">
      <ErrorSummary title="The change was not saved" errors={reasonError ? [{ fieldId: 'return-reason', message: reasonError }] : failed} focusKey={attempt} />{reload}
      <DetailList items={[{ label: spec.singular, value: title }, ...(shown === 'publish' || shown === 'update' ? publishDetails : [])]} />
      {shown === 'publish' && <><p>It becomes public in the database as soon as you confirm. {website}</p><p>{history(spec.kind)}</p></>}
      {shown === 'update' && <><p>There is no separate draft of a published record. Your changes replace the public version as soon as you confirm. {website}</p><p>{history(spec.kind)}</p></>}
      {shown === 'return' && <p>{status === 'published' ? `It stops being public immediately${publicSite ? ' and disappears from the public website' : ''}, and stays private until it is published again.` : status === 'archived' ? 'It becomes an editable draft. It stays private until it is published again.' : status === 'in_review' ? 'The review ends and it becomes an editable draft.' : 'Its approval is withdrawn and it becomes an editable draft.'}</p>}
      {shown === 'return' && <div><FormField id="return-reason" label="Reason" required error={reasonError || undefined} help="Officers who can open this record see it. Do not include personal details.">{props => <textarea {...props} rows={3} value={reason} onChange={event => setReason(event.target.value)} />}</FormField><CharCount value={reason} min={5} max={500} /></div>}
      {shown === 'archive' && <><p>{status === 'published' ? 'It stops being public immediately. ' : ''}Nothing is deleted: an Admin or Approver can return it to draft later.{spec.kind === 'event' && ' Visitors do not see a cancellation notice.'}</p><p>{history(spec.kind)}</p></>}
      {(shown === 'publish' || shown === 'update') && publishWarning}
      <div className="admin-savebar"><Button variant="pill-solid" disabled={pending} onClick={confirm}>{pending ? 'Saving…' : { publish: 'Publish now', update: 'Save and update public record', return: 'Return to draft', archive: 'Archive' }[shown as 'publish']}</Button><Button data-initial-focus onClick={() => setAsking(null)}>Cancel</Button></div>
    </div></AdminDialog>
    <AdminDialog open={reviewing} kicker="History" title={title} className="b2-dialog--wide" onClose={() => setReviewing(false)}><div className="admin-form">{record && <History resource={past} retry={retry} record={record} fields={spec.fields} keeps={keepsRevisions(spec.kind)} />}<div className="admin-savebar"><Button data-initial-focus onClick={() => setReviewing(false)}>Close history</Button></div></div></AdminDialog>
    <AdminDialog open={previewing} kicker="Preview · not a public page" title={`${spec.singular} preview`} className="b2-dialog--wide" onClose={() => setPreviewing(false)}><div className="admin-form"><article className="b2-preview-frame">{preview}</article><div className="admin-savebar"><Button data-initial-focus onClick={() => setPreviewing(false)}>Return to editor</Button></div></div></AdminDialog>
  </section>
}
