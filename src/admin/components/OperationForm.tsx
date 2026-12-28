import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Button } from '../../components/ui'
import type { FailureKind } from '../data/errors'
import { useSubmit } from '../data/operation'
import type { Operation } from '../data/operation'
import { ErrorSummary, FormField } from './Forms'
import { GuardNote } from './Records'
import { REASON } from './reason'
import { CharCount } from '../screens/editorial/FieldGrid'
export interface Problem { fieldId?: string; message: string }
/** One guarded write in a dialog: validation summary, pending state, preserved input and a single primary action. */
export function OperationForm<T, R>({ operation, input, validate, onDone, onCancel, onFailure, submitLabel, pendingLabel = 'Saving…', cancelLabel, danger, note, children }: { operation: Operation<T, R>; input: () => T; validate?: () => Problem[]; onDone: (result: R) => void; onCancel: () => void; /** An extra control for some failures, such as loading the current version. */ onFailure?: (kind: FailureKind) => ReactNode; submitLabel: string; pendingLabel?: string; cancelLabel?: string; danger?: boolean; note?: ReactNode; children: ReactNode }) {
  const { pending, failure, submit, clear } = useSubmit(), [errors, setErrors] = useState<Problem[]>([]), [attempt, setAttempt] = useState(0)
  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!operation.available || pending) return
    const found = validate?.() ?? []
    setErrors(found); setAttempt(value => value + 1)
    if (found.length) { clear(); return }
    const results: R[] = []
    if (await submit(async signal => { results.push(await operation.run(input(), signal)) }) === 'committed') onDone(results[0])
  }
  const primary = <Button type="submit" {...(danger ? { className: 'admin-danger' } : { variant: 'pill-solid' as const })} disabled={pending || !operation.available}>{pending ? pendingLabel : submitLabel}</Button>
  return <form onSubmit={onSubmit} noValidate aria-busy={pending} className="admin-form">
    <ErrorSummary title={failure ? 'The change was not saved' : 'Check these details'} errors={failure ? [{ message: failure.message }] : errors} focusKey={attempt} />
    {failure && onFailure?.(failure.kind)}
    {children}
    {!operation.available && <GuardNote>{operation.reason}</GuardNote>}
    {note && <p className="admin-help">{note}</p>}
    <div className="admin-savebar">{primary}<Button data-initial-focus={danger || undefined} onClick={onCancel}>{cancelLabel ?? (danger ? 'Keep as is' : 'Cancel')}</Button></div>
  </form>
}
export function ReasonField({ id, label, help, value, error, focus, onChange }: { id: string; label: string; help: string; value: string; error?: string | null; focus?: boolean; onChange: (value: string) => void }) {
  return <div className="b3-reason"><FormField id={id} label={label} required help={help} error={error ?? undefined}>{props => <textarea {...props} data-initial-focus={focus || undefined} rows={3} value={value} onChange={event => onChange(event.target.value)} />}</FormField><CharCount value={value} min={REASON[0]} max={REASON[1]} /></div>
}
