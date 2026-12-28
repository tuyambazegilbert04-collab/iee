import { useRef } from 'react'
import type { ReactNode } from 'react'
import { FormField } from '../../components/Forms'
import type { RecordValues } from '../../services/records'
import { fieldId } from './fields'
import type { FieldErrors, FieldSpec } from './fields'
const marks: readonly { label: string; name: string; apply: (selected: string) => string; line?: boolean }[] = [
  { label: 'H2', name: 'Heading level 2', apply: s => `## ${s || 'Heading'}`, line: true }, { label: 'H3', name: 'Heading level 3', apply: s => `### ${s || 'Heading'}`, line: true },
  { label: 'Bold', name: 'Bold', apply: s => `**${s || 'text'}**` }, { label: 'Italic', name: 'Italic', apply: s => `*${s || 'text'}*` }, { label: 'Link', name: 'Link', apply: s => `[${s || 'link text'}](https://)` },
  { label: 'List', name: 'Bulleted list', apply: s => (s || 'Item').split('\n').map(line => `- ${line}`).join('\n'), line: true }, { label: 'Quote', name: 'Quotation', apply: s => (s || 'Quotation').split('\n').map(line => `> ${line}`).join('\n'), line: true },
]
export function MarkdownField({ props, value, locked, onChange }: { props: { id: string; 'aria-describedby'?: string; 'aria-invalid': boolean; required: boolean }; value: string; locked: boolean; onChange: (value: string) => void }) {
  const area = useRef<HTMLTextAreaElement>(null)
  const insert = (mark: typeof marks[number]) => {
    const element = area.current; if (!element) return
    const { selectionStart: from, selectionEnd: to } = element, before = value.slice(0, from), added = mark.apply(value.slice(from, to))
    const lead = mark.line && before && !before.endsWith('\n') ? '\n\n' : ''
    onChange(before + lead + added + value.slice(to))
    requestAnimationFrame(() => { element.focus(); element.setSelectionRange(from + lead.length, from + lead.length + added.length) })
  }
  return <div className="b2-md-editor"><div className="b2-md-toolbar" role="group" aria-label="Formatting">{marks.map(mark => <button key={mark.label} type="button" className="b2-md-btn" aria-label={mark.name} disabled={locked} onClick={() => insert(mark)}>{mark.label}</button>)}</div>
    <textarea {...props} ref={area} className="b2-md-textarea" rows={10} readOnly={locked} value={value} onChange={event => onChange(event.target.value)} /></div>
}
export function CharCount({ value, min, max }: { value: string; min?: number; max?: number }) {
  const length = [...value.trim()].length
  return <span className="b2-char-row" data-over={(max !== undefined && length > max) || undefined}>{length.toLocaleString('en-GB')}{max !== undefined && ` / ${max.toLocaleString('en-GB')}`} characters{min !== undefined && length < min && ` (at least ${min})`}</span>
}
/** Renders record fields from their specifications. `after` places extra guidance directly below one field. */
export function FieldGrid({ specs, values, errors, locked, onChange, after }: { specs: readonly FieldSpec[]; values: RecordValues; errors: FieldErrors; locked: boolean; onChange: (key: string, value: string | boolean) => void; after?: Readonly<Record<string, ReactNode>> }) {
  return <div className="b2-fields">{specs.filter(spec => !spec.when || spec.when(values)).map(spec => {
    const stored = values[spec.key], value = typeof stored === 'string' ? stored : '', id = fieldId(spec.key), extra = after?.[spec.key]
    const change = (event: { target: { value: string } }) => onChange(spec.key, event.target.value)
    if (spec.control === 'flag') return <div key={spec.key} className={spec.half ? 'is-half' : undefined}><label className="admin-check"><input id={id} type="checkbox" checked={stored === true} disabled={locked} onChange={event => onChange(spec.key, event.target.checked)} /><span>{spec.label}{spec.help && <small>{spec.help}</small>}</span></label>{extra}</div>
    const min = spec.control === 'markdown' && values.has_detail_page === true ? 120 : spec.min
    return <div key={spec.key} className={spec.half ? 'is-half' : undefined}><FormField id={id} label={spec.label} required={spec.required} help={spec.help} error={errors.find(error => error.fieldId === id)?.message}>{props =>
      spec.control === 'markdown' ? <MarkdownField props={props} value={value} locked={locked} onChange={next => onChange(spec.key, next)} />
        : spec.control === 'area' ? <textarea {...props} rows={3} readOnly={locked} value={value} onChange={change} />
          : spec.control === 'select' ? <select {...props} disabled={locked} value={value} onChange={change}>{(!value || !spec.options?.some(option => option.value === value)) && <option value={value}>{value ? 'Unavailable selection' : 'Choose…'}</option>}{spec.options?.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
            : <><input {...props} type={spec.control === 'time' ? 'datetime-local' : spec.control === 'slug' ? 'text' : spec.control} inputMode={spec.control === 'number' ? 'numeric' : undefined} min={spec.control === 'number' ? spec.min ?? 0 : undefined} spellCheck={spec.control === 'slug' ? false : undefined} autoCapitalize={spec.control === 'slug' ? 'none' : undefined} list={spec.suggestions && `${id}-suggestions`} readOnly={locked} value={value} onChange={change} />{spec.suggestions && <datalist id={`${id}-suggestions`}>{spec.suggestions.map(item => <option key={item} value={item} />)}</datalist>}</>}</FormField>
      {spec.control !== 'number' && spec.max !== undefined && (spec.min !== undefined || spec.control === 'area' || spec.control === 'markdown') && <CharCount value={value} min={min} max={spec.max} />}{extra}</div>
  })}</div>
}
