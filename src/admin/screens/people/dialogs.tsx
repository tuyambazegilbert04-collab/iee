import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { ErrorSummary, FormField } from '../../components/Forms'
import { GuardNote } from '../../components/Records'
import { useSubmit } from '../../data/operation'
import type { Operation } from '../../data/operation'
import type { ResourceKind, StaffRole } from '../../auth/access'
import type { Officer, PeopleService, ScopeTarget } from '../../services/people'
import { Button } from '../../../components/ui'
import { emailError, kindLabel, reasonError, roles } from './rules'
type FieldError = { fieldId?: string; message: string }
/** Shared shell for every confirmation: guard, summary, pending state, and one primary action. */
function OperationForm<T>({ operation, input, validate, onDone, onCancel, submitLabel, pendingLabel, danger, children }: { operation: Operation<T>; input: () => T; validate?: () => FieldError[]; onDone: () => void; onCancel: () => void; submitLabel: string; pendingLabel: string; danger?: boolean; children: ReactNode }) {
  const { pending, failure, submit, clear } = useSubmit(), [errors, setErrors] = useState<FieldError[]>([]), [attempt, setAttempt] = useState(0)
  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!operation.available || pending) return
    const found = validate?.() ?? []
    setErrors(found); setAttempt(value => value + 1)
    if (found.length) { clear(); return }
    if (await submit(signal => operation.run(input(), signal)) === 'committed') onDone()
  }
  return <form onSubmit={onSubmit} noValidate aria-busy={pending} className="admin-form">
    <ErrorSummary title={failure ? 'The change was not saved' : 'Check these details'} errors={failure ? [{ message: failure.message }] : errors} focusKey={attempt} />
    {children}
    {!operation.available && <GuardNote>{operation.reason}</GuardNote>}
    <div className="admin-savebar">
      {danger ? <><Button type="submit" className="admin-danger" disabled={pending || !operation.available}>{pending ? pendingLabel : submitLabel}</Button><Button data-initial-focus onClick={onCancel}>Keep as is</Button></>
        : <><Button type="submit" variant="pill-solid" disabled={pending || !operation.available}>{pending ? pendingLabel : submitLabel}</Button><Button onClick={onCancel}>Cancel</Button></>}
    </div>
  </form>
}
interface Done { onDone: (message: string) => void; onCancel: () => void }
export function InviteForm({ service, initial, onDone, onCancel }: Done & { service: PeopleService; initial?: { email: string; name: string; role: StaffRole } }) {
  const [name, setName] = useState(initial?.name ?? ''), [email, setEmail] = useState(initial?.email ?? ''), [role, setRole] = useState<StaffRole>(initial?.role ?? 'COORDINATOR'), [checked, setChecked] = useState(false)
  const nameError = name.trim().length >= 2 && name.trim().length <= 160 ? null : 'Enter the officer’s full name.', address = emailError(email)
  return <OperationForm operation={service.invite} input={() => ({ name: name.trim(), email: email.trim().toLowerCase(), role })} submitLabel="Send invitation" pendingLabel="Sending…" onCancel={onCancel} onDone={() => onDone(`Invitation created for ${email.trim().toLowerCase()}.`)}
    validate={() => { setChecked(true); return [...(nameError ? [{ fieldId: 'invite-name', message: nameError }] : []), ...(address ? [{ fieldId: 'invite-email', message: address }] : [])] }}>
    <FormField id="invite-name" label="Officer full name" required error={checked && nameError || undefined}>{props => <input {...props} data-initial-focus autoComplete="off" value={name} onChange={e => setName(e.target.value)} />}</FormField>
    <FormField id="invite-email" label="Verified email address" required help="The officer must sign in with this exact verified address." error={checked && address || undefined}>{props => <input {...props} type="email" autoComplete="off" value={email} onChange={e => setEmail(e.target.value)} />}</FormField>
    <FormField id="invite-role" label="Role" required help="Assign event, session or form scopes after the officer accepts.">{props => <select {...props} value={role} onChange={e => setRole(e.target.value as StaffRole)}>{roles.map(item => <option key={item.id} value={item.id}>{item.id} — {item.summary}</option>)}</select>}</FormField>
    <GuardNote><strong>Email quota:</strong> sending uses 1 unit of the shared Brevo daily allowance. The invitation expires after 7 days.</GuardNote>
  </OperationForm>
}
export function ScopeForm({ service, officers, targets, officerId, onDone, onCancel }: Done & { service: PeopleService; officers: readonly Officer[]; targets: readonly ScopeTarget[]; officerId?: string }) {
  const eligible = officers.filter(officer => officer.active && officer.role)
  const [userId, setUserId] = useState(eligible.find(officer => officer.id === officerId)?.id ?? eligible[0]?.id ?? ''), [target, setTarget] = useState(targets[0] ? `${targets[0].kind}:${targets[0].id}` : '')
  const officer = eligible.find(item => item.id === userId), selected = targets.find(item => `${item.kind}:${item.id}` === target)
  return <OperationForm operation={service.assignScope} input={() => ({ userId, kind: target.split(':')[0] as ResourceKind, resourceId: target.slice(target.indexOf(':') + 1) })} submitLabel="Save scope" pendingLabel="Saving…" onCancel={onCancel} onDone={() => onDone(`${selected?.label} assigned to ${officer?.name}.`)}
    validate={() => [...(officer ? [] : [{ fieldId: 'scope-officer', message: 'Choose an active officer.' }]), ...(selected ? [] : [{ fieldId: 'scope-target', message: 'Choose a resource.' }])]}>
    <FormField id="scope-officer" label="Officer account" required>{props => <select {...props} data-initial-focus value={userId} onChange={e => setUserId(e.target.value)}>{eligible.map(item => <option key={item.id} value={item.id}>{item.name} · {item.role}</option>)}</select>}</FormField>
    <FormField id="scope-target" label="Target resource" required help={targets.length ? undefined : 'No events, sessions or forms are available to assign.'}>{props => <select {...props} value={target} onChange={e => setTarget(e.target.value)}>{targets.map(item => <option key={`${item.kind}:${item.id}`} value={`${item.kind}:${item.id}`}>{kindLabel[item.kind]} · {item.label}</option>)}</select>}</FormField>
    <GuardNote><strong>What this grants:</strong> access to this resource with the permissions of the officer’s existing role. It adds no new permission, and the server checks every request.</GuardNote>
  </OperationForm>
}
export function RoleForm({ service, officer, role, onDone, onCancel }: Done & { service: PeopleService; officer: Officer; role: StaffRole }) {
  const [reason, setReason] = useState(''), [checked, setChecked] = useState(false), error = reasonError(reason)
  return <OperationForm operation={service.setRole} input={() => ({ userId: officer.id, role, reason: reason.trim() })} submitLabel="Confirm role change" pendingLabel="Saving…" onCancel={onCancel} onDone={() => onDone(`${officer.name} is now ${role}.`)}
    validate={() => { setChecked(true); return error ? [{ fieldId: 'role-reason', message: error }] : [] }}>
    <p>Change <strong>{officer.name}</strong> from <strong>{officer.role ?? 'no role'}</strong> to <strong>{role}</strong>.</p>
    {role === 'ADMIN' && <GuardNote><strong>Full authority:</strong> an Admin can manage every officer, setting and record.</GuardNote>}
    <FormField id="role-reason" label="Reason" required help="5 to 300 characters. Recorded with the assignment." error={checked && error || undefined}>{props => <textarea {...props} data-initial-focus value={reason} onChange={e => setReason(e.target.value)} />}</FormField>
  </OperationForm>
}
export function ActiveForm({ service, officer, onDone, onCancel }: Done & { service: PeopleService; officer: Officer }) {
  const active = !officer.active
  return <OperationForm danger={!active} operation={service.setActive} input={() => ({ userId: officer.id, active })} submitLabel={active ? 'Reactivate officer' : 'Confirm deactivation'} pendingLabel="Saving…" onCancel={onCancel} onDone={() => onDone(`${officer.name} is now ${active ? 'active' : 'inactive'}.`)}>
    <p>{active ? <>Restore <strong>{officer.name}</strong> with the {officer.role ?? 'unassigned'} role and any scopes still recorded.</> : <>Deactivate <strong>{officer.name}</strong>? The server refuses their next request, even from an open tab. Their role, scopes and audit history are kept, so reactivating restores the same access.</>}</p>
  </OperationForm>
}
export function ConfirmForm<T>({ operation, input, label, children, done, onDone, onCancel }: Done & { operation: Operation<T>; input: T; label: string; children: ReactNode; done: string }) {
  return <OperationForm danger operation={operation} input={() => input} submitLabel={label} pendingLabel="Saving…" onCancel={onCancel} onDone={() => onDone(done)}>{children}</OperationForm>
}
export function ExportForm({ service, synthetic, onDone, onCancel }: Done & { service: PeopleService; synthetic: boolean }) {
  return <OperationForm operation={service.exportParticipants} input={() => ({ audience: 'opted_in' as const })} submitLabel="Request export" pendingLabel="Requesting…" onCancel={onCancel} onDone={() => onDone(synthetic ? 'Synthetic export confirmed. No file was created.' : 'Export completed.')}>
    <p>Export contacts who opted in to branch updates. Unsubscribed and suppressed contacts are excluded.</p>
    <GuardNote><strong>Confidential:</strong> the server must neutralize spreadsheet formulas and record the export against your account. Do not keep exported contacts on shared devices.</GuardNote>
  </OperationForm>
}
