import { useId, useState } from 'react'
import type { FormFieldDefinition, FormSchema } from '../../services/forms'
import { isShown, normalize } from './rules'
import type { Answer } from './rules'
/** Working controls with nowhere to send answers, so conditions can be tried before publication. */
export function FormPreview({ schema }: { schema: FormSchema }) {
  const base = useId(), [answers, setAnswers] = useState<Record<string, Answer>>({})
  return <FormQuestions base={base} schema={schema} answers={answers} onAnswer={(id, value) => setAnswers(current => ({ ...current, [id]: value }))} />
}
/** The questions of one form version, answered by the caller. Control ids are `base-questionId`. */
export function FormQuestions({ base, schema, answers, errors = {}, onAnswer: set }: { base: string; schema: FormSchema; answers: Readonly<Record<string, Answer>>; errors?: Readonly<Record<string, string>>; onAnswer: (id: string, value: Answer) => void }) {
  const { sections, fields } = normalize(schema)
  const question = (field: FormFieldDefinition) => {
    const id = `${base}-${field.id}`, answer = answers[field.id], error = errors[field.id], hintId = field.helpText ? `${id}-help` : undefined, help = [hintId, error && `${id}-error`].filter(Boolean).join(' ') || undefined, invalid = error ? true : undefined, { minLength, maxLength, min, max } = field.validation ?? {}
    const mark = field.required ? ' (required)' : ' (optional)', hint = <>{field.helpText && <small id={hintId}>{field.helpText}</small>}{error && <span id={`${id}-error`} className="admin-field-error">{error}</span>}</>
    if (field.type === 'CONSENT') return <div key={field.id} data-question={field.id}><label className="admin-check"><input id={id} type="checkbox" aria-describedby={help} aria-invalid={invalid} checked={answer === true} onChange={event => set(field.id, event.target.checked)} /><span>{field.label}{mark}{hint}</span></label></div>
    if (field.type === 'RADIO' || field.type === 'CHECKBOX') { const many = field.type === 'CHECKBOX', chosen = Array.isArray(answer) ? answer as readonly string[] : []
      return <fieldset key={field.id} id={id} tabIndex={-1} data-question={field.id} className="b2-choices" aria-describedby={help}><legend>{field.label}{mark}</legend>{field.options?.map(option => <label key={option} className="admin-check"><input type={many ? 'checkbox' : 'radio'} name={id} checked={many ? chosen.includes(option) : answer === option} onChange={event => set(field.id, many ? event.target.checked ? [...chosen, option] : chosen.filter(item => item !== option) : option)} /><span>{option}</span></label>)}{hint}</fieldset> }
    const shared = { id, 'aria-describedby': help, 'aria-invalid': invalid, required: field.required, value: typeof answer === 'string' ? answer : '' }, change = (event: { target: { value: string } }) => set(field.id, event.target.value)
    return <div key={field.id} data-question={field.id} className="admin-field"><label htmlFor={id}>{field.label}{mark}</label>{field.type === 'SELECT' ? <select {...shared} onChange={change}><option value="">Choose…</option>{field.options?.map(option => <option key={option}>{option}</option>)}</select>
      : field.type === 'LONG_TEXT' ? <textarea {...shared} rows={4} minLength={minLength} maxLength={maxLength} onChange={change} />
        : <input {...shared} type={{ SHORT_TEXT: 'text', EMAIL: 'email', PHONE: 'tel', NUMBER: 'number', DATE: 'date' }[field.type as 'EMAIL']} autoComplete="off" minLength={minLength} maxLength={maxLength} min={min} max={max} onChange={change} />}{hint}</div>
  }
  const shown = fields.filter(field => isShown(field, answers)), loose = shown.filter(field => !sections.some(section => section.id === field.sectionId))
  return <div className="b2-form-preview">{loose.map(question)}{sections.map(section => { const inside = shown.filter(field => field.sectionId === section.id); return inside.length > 0 && <section key={section.id} aria-label={section.label}><h3>{section.label}</h3>{inside.map(question)}</section> })}</div>
}
