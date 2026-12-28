import type { FormSchema } from '../../services/forms'
import { normalize } from '../forms/rules'
const show = (value: unknown) => value === undefined || value === null || value === '' ? 'Not answered' : value === true ? 'Yes' : value === false ? 'No' : Array.isArray(value) ? value.join('; ') || 'Not answered' : String(value)
/** Answers against the exact form version that was completed. Rendered as plain text. */
export function Answers({ schema, answers }: { schema: FormSchema; answers: Readonly<Record<string, unknown>> }) {
  return <dl className="b3-answers">{normalize(schema).fields.filter(field => field.id !== 'full_name' && field.id !== 'email').map(field => <div key={field.id}><dt>{field.label}</dt><dd>{show(answers[field.id])}</dd></div>)}</dl>
}
