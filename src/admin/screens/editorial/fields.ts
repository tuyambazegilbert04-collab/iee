import type { RecordValues } from '../../services/records'
export type FieldErrors = readonly { fieldId: string; message: string }[]
export interface FieldSpec {
  key: string; label: string
  control: 'text' | 'area' | 'markdown' | 'select' | 'flag' | 'date' | 'time' | 'number' | 'url' | 'email' | 'slug'
  required?: boolean; min?: number; max?: number; help?: string; half?: boolean
  options?: readonly { value: string; label: string }[]
  suggestions?: readonly string[]
  /** Hidden fields are neither shown nor checked. Their stored value is kept. */
  when?: (values: RecordValues) => boolean
}
export function text(values: RecordValues, key: string) { const value = values[key]; return typeof value === 'string' ? value.trim() : '' }
export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export const slugFrom = (title: string) => title.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '')
export const fieldId = (key: string) => `record-${key}`
const count = (value: string) => [...value].length
/** Checks one value against its specification. The database applies the same limits. */
export function fieldError(spec: FieldSpec, values: RecordValues): string | null {
  if (spec.control === 'flag') return null
  const value = text(values, spec.key), name = spec.label
  if (!value) return spec.required ? `${name}: enter a value.` : null
  if (spec.control === 'slug' && !SLUG.test(value)) return `${name}: use lowercase letters, numbers and single hyphens only.`
  if (spec.control === 'url' && !/^https:\/\/[^\s.]+\.\S+$/.test(value)) return `${name}: enter a full address starting with https://.`
  if (spec.control === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return `${name}: enter a valid email address.`
  if (spec.control === 'number') { const number = Number(value); return Number.isInteger(number) && number >= (spec.min ?? 0) && number <= (spec.max ?? 32767) ? null : `${name}: enter a whole number from ${spec.min ?? 0} to ${(spec.max ?? 32767).toLocaleString('en-GB')}.` }
  if (spec.control === 'select') return spec.options?.some(option => option.value === value) ? null : `${name}: choose one of the options.`
  if (spec.min && count(value) < spec.min) return `${name}: enter at least ${spec.min} characters.`
  if (spec.max && count(value) > spec.max) return `${name}: use at most ${spec.max.toLocaleString('en-GB')} characters.`
  return null
}
export function fieldErrors(specs: readonly FieldSpec[], values: RecordValues): { fieldId: string; message: string }[] {
  return specs.flatMap(spec => { if (spec.when && !spec.when(values)) return []; const message = fieldError(spec, values); return message ? [{ fieldId: fieldId(spec.key), message }] : [] })
}
/** has_detail_page needs a body of at least 120 characters in every table that has the column. */
export const DETAIL_MIN = 120
export const detailFields: readonly FieldSpec[] = [
  { key: 'has_detail_page', label: 'Include a standalone detail page', control: 'flag', help: `Needs at least ${DETAIL_MIN} characters of body content. Leave off for a card-only entry.` },
  { key: 'body_md', label: 'Body content', control: 'markdown', max: 20000, when: values => values.has_detail_page === true || Boolean(text(values, 'body_md')) },
]
export function detailError(values: RecordValues) { return values.has_detail_page === true && count(text(values, 'body_md')) < DETAIL_MIN ? [{ fieldId: fieldId('body_md'), message: `Body content: a detail page needs at least ${DETAIL_MIN} characters (now ${count(text(values, 'body_md'))}).` }] : [] }
