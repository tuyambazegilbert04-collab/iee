import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode, FormEvent } from 'react'
import { Button } from '../../components/ui'
import { useSubmit } from '../data/operation'
export function FormField({ id: fixedId, label, help, error, required, children }: { id?: string; label: string; help?: string; error?: string; required?: boolean; children: (props: { id: string; 'aria-describedby'?: string; 'aria-invalid': boolean; required: boolean }) => ReactNode }) {
  const generated = useId(), id = fixedId ?? generated, description = [help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(' ') || undefined
  return <div className="admin-field"><label htmlFor={id}>{label} {required ? '(required)' : '(optional)'}</label>{children({ id, 'aria-describedby': description, 'aria-invalid': Boolean(error), required: Boolean(required) })}{help && <small id={`${id}-help`}>{help}</small>}{error && <p id={`${id}-error`} className="admin-field-error">{error}</p>}</div>
}
/** Focusable summary; each entry moves focus to its field without discarding input. */
export function ErrorSummary({ title, errors, focusKey }: { title: string; errors: readonly { fieldId?: string; message: string }[]; focusKey: number }) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => { if (errors.length) root.current?.focus() }, [focusKey, errors.length])
  if (!errors.length) return null
  return <div className="admin-error-summary" role="alert" tabIndex={-1} ref={root}><strong>{title}</strong><ul>{errors.map(error => <li key={error.message}>{error.fieldId ? <a href={`#${error.fieldId}`} onClick={event => { event.preventDefault(); document.getElementById(error.fieldId!)?.focus() }}>{error.message}</a> : error.message}</li>)}</ul></div>
}
export function ReviewForm({ save }: { save: (value: string, signal: AbortSignal) => Promise<void> }) {
  const [value, setValue] = useState(''), [invalid, setInvalid] = useState(''), [success, setSuccess] = useState(false)
  const errorSummary = useRef<HTMLDivElement>(null), { pending, failure, submit: run, clear } = useSubmit()
  const error = invalid || (failure ? 'The review was rejected. Your input has been preserved.' : '')
  const focusSummary = () => requestAnimationFrame(() => errorSummary.current?.focus())
  const submit = async (event: FormEvent) => {
    event.preventDefault(); if (pending) return
    setSuccess(false)
    if (value.trim().length < 10) { clear(); setInvalid('Enter at least 10 characters for the review reason.'); focusSummary(); return }
    setInvalid('')
    const outcome = await run(signal => save(value, signal))
    if (outcome === 'committed') setSuccess(true); else if (outcome === 'failed') focusSummary()
  }
  return <form onSubmit={submit} noValidate aria-busy={pending}>
    {error && <div className="admin-field-error" ref={errorSummary} tabIndex={-1} role="alert"><strong>Review could not be saved</strong><p>{error}</p></div>}
    <FormField label="Review reason" required help="A minimum of 10 characters. Do not include participant information." error={error}>{props => <textarea {...props} value={value} onChange={e => setValue(e.target.value)} disabled={pending} />}</FormField>
    <Button type="submit" disabled={pending}>{pending ? 'Saving review…' : 'Save review'}</Button>{success && <p role="status">The adapter confirmed the review.</p>}
  </form>
}
