import { fromKigali } from '../../services/recordKinds'
import type { FieldType, FormCondition, FormFieldDefinition, FormPurpose, FormSchema, FormSection, FormSettings, FormStatus } from '../../services/forms'
import { SLUG } from '../editorial/fields'
export const LIMITS = { fields: 40, sections: 12, options: 50, optionLength: 120, label: 120, sectionLabel: 100, text: 6000, help: 300, description: 1000, notice: [20, 1000], retention: [30, 3650] } as const
export const typeLabels: Record<FieldType, { label: string; hint: string }> = {
  SHORT_TEXT: { label: 'Short text', hint: 'One line' }, LONG_TEXT: { label: 'Long text', hint: 'Up to 6,000 characters' }, EMAIL: { label: 'Email', hint: 'Email address' }, PHONE: { label: 'Telephone', hint: '7 to 18 digits' }, NUMBER: { label: 'Number', hint: 'Smallest and largest value' }, DATE: { label: 'Date', hint: 'Calendar date' },
  SELECT: { label: 'Dropdown', hint: 'One choice from a list' }, RADIO: { label: 'Radio group', hint: 'One visible choice' }, CHECKBOX: { label: 'Checkbox group', hint: 'Several choices' }, CONSENT: { label: 'Consent box', hint: '“I agree” statement' },
}
export const purposeLabels: Record<FormPurpose, string> = { contact_inquiry: 'Contact inquiry', event_registration: 'Event registration', session_attendance: 'Session attendance', membership_interest: 'Membership interest', volunteer_application: 'Volunteering', project_submission: 'Project submission', research_contribution: 'Research contribution', event_feedback: 'Event feedback', newsletter_subscription: 'Newsletter', general_institutional: 'General institutional form' }
export const formStatusLabels: Record<FormStatus, string> = { draft: 'Draft', published: 'Published', closed: 'Closed', archived: 'Archived' }
export const formStatusTones: Record<FormStatus, 'live' | 'info' | 'warning' | 'off'> = { draft: 'warning', published: 'live', closed: 'info', archived: 'off' }
/** Every form identifies its participant. These two questions cannot be removed, hidden or made optional. */
export const isIdentity = (id: string) => id === 'full_name' || id === 'email'
export const isChoice = (type: FieldType) => type === 'SELECT' || type === 'RADIO' || type === 'CHECKBOX'
export const isText = (type: FieldType) => type === 'SHORT_TEXT' || type === 'LONG_TEXT'
export const operatorFor = (type: FieldType): FormCondition['operator'] => type === 'CHECKBOX' ? 'includes' : 'equals'
export const newId = (prefix: string, taken: readonly { id: string }[]) => { for (;;) { const id = `${prefix}-${Array.from(crypto.getRandomValues(new Uint8Array(4)), byte => (byte % 36).toString(36)).join('')}`; if (!taken.some(item => item.id === id)) return id } }
/** Questions that may control another question: a visible choice question with no condition of its own. */
export const controllers = (fields: readonly FormFieldDefinition[], id: string) => fields.filter(field => field.id !== id && isChoice(field.type) && field.visible && !field.condition && (field.options?.length ?? 0) > 0)
export const controlled = (fields: readonly FormFieldDefinition[], id: string) => fields.filter(field => field.condition?.fieldId === id)
/** Removes conditions that no longer point at an existing choice, and says which questions changed. */
export function repairConditions(fields: readonly FormFieldDefinition[]): { fields: FormFieldDefinition[]; cleared: string[] } {
  const cleared: string[] = []
  return { cleared, fields: fields.map(field => {
    if (!field.condition) return field
    const { condition, ...rest } = field, source = controllers(fields, field.id).find(item => item.id === condition.fieldId)
    if (source?.options?.includes(condition.value)) return { ...field, condition: { ...condition, operator: operatorFor(source.type) } }
    cleared.push(field.label); return rest
  }) }
}
/** Stored order: sections first, then the position inside each section. */
export function normalize(schema: FormSchema): FormSchema {
  const sections = [...schema.sections].sort((a, b) => a.order - b.order).map((section, order): FormSection => ({ id: section.id, label: section.label.trim(), order }))
  const rank = (field: FormFieldDefinition) => { const index = sections.findIndex(section => section.id === field.sectionId); return index < 0 ? -1 : index }
  const fields = [...schema.fields].sort((a, b) => rank(a) - rank(b) || a.order - b.order).map((field, order): FormFieldDefinition => {
    const { helpText, options, validation, ...rest } = field, limits = validation && Object.entries(validation).filter(([, value]) => value !== undefined)
    return { ...rest, label: field.label.trim(), order, ...(helpText?.trim() ? { helpText: helpText.trim() } : {}), ...(isChoice(field.type) ? { options: options ?? [] } : {}), ...(limits?.length ? { validation: Object.fromEntries(limits) } : {}) }
  })
  return { version: schema.version, sections, fields }
}
export function moveField(schema: FormSchema, id: string, by: -1 | 1): FormSchema {
  const { sections, fields } = normalize(schema), index = fields.findIndex(field => field.id === id), field = fields[index], other = fields[index + by]
  if (!field) return schema
  const at = sections.findIndex(section => section.id === field.sectionId)
  if (other && other.sectionId === field.sectionId) { const next = [...fields]; next[index] = other; next[index + by] = field; return { ...schema, sections, fields: next.map((item, order) => ({ ...item, order })) } }
  // At the edge of a section the question moves into the neighbouring one.
  const target = sections[at + by]
  return target ? { ...schema, sections, fields: fields.map(item => item.id === id ? { ...item, sectionId: target.id, order: by < 0 ? 1000 : -1 } : item) } : schema
}
export const canMove = (schema: FormSchema, id: string, by: -1 | 1) => { const { sections, fields } = normalize(schema), index = fields.findIndex(field => field.id === id), at = sections.findIndex(section => section.id === fields[index]?.sectionId); return fields[index + by]?.sectionId === fields[index]?.sectionId && fields[index + by] !== undefined || sections[at + by] !== undefined }
export type FormProblem = { message: string; target: { tab: 'details' | 'settings' | 'builder'; elementId: string; fieldId?: string } }
const length = (value: string) => [...value.trim()].length
const whole = (value: string) => /^\d+$/.test(value.trim()) ? Number(value) : NaN
export function settingsProblems(settings: FormSettings): FormProblem[] {
  const problems: FormProblem[] = [], add = (tab: 'details' | 'settings', elementId: string, message: string) => problems.push({ message, target: { tab, elementId } })
  if (length(settings.title) < 3 || length(settings.title) > 180) add('details', 'form-title', 'Form title: use 3 to 180 characters.')
  if (!SLUG.test(settings.slug.trim())) add('details', 'form-slug', 'Web address name: use lowercase letters, numbers and single hyphens only.')
  if (length(settings.description) > LIMITS.description) add('settings', 'form-description', 'Description: use at most 1,000 characters.')
  const days = whole(settings.retentionDays); if (!(days >= LIMITS.retention[0] && days <= LIMITS.retention[1])) add('settings', 'form-retention', 'Data retention: enter 30 to 3,650 days.')
  if (settings.maxSubmissions.trim() && !(whole(settings.maxSubmissions) >= 1 && whole(settings.maxSubmissions) <= 1_000_000)) add('settings', 'form-maximum', 'Maximum submissions: enter a whole number of at least 1, or leave it empty.')
  if (settings.opensAt && settings.closesAt && Date.parse(fromKigali(settings.closesAt)!) <= Date.parse(fromKigali(settings.opensAt)!)) add('settings', 'form-closes', 'Closing time: choose a time after the opening time.')
  return problems
}
/** Same limits as public.validate_form_schema_json(), stated per question. */
export function schemaProblems(schema: FormSchema): FormProblem[] {
  const problems: FormProblem[] = [], { fields, sections } = schema
  const add = (fieldId: string, elementId: string, message: string) => problems.push({ message, target: { tab: 'builder', elementId, fieldId } })
  for (const [i, section] of sections.entries()) if (length(section.label) < 1 || length(section.label) > LIMITS.sectionLabel) problems.push({ message: `Section ${i + 1}: enter a name of 1 to 100 characters.`, target: { tab: 'builder', elementId: `section-${section.id}` } })
  for (const field of fields) {
    const name = field.label.trim() || 'Untitled question', { minLength, maxLength, min, max } = field.validation ?? {}, options = field.options ?? []
    if (length(field.label) < 1 || length(field.label) > LIMITS.label) add(field.id, 'question-label', `${name}: enter a question label of 1 to 120 characters.`)
    if (length(field.helpText ?? '') > LIMITS.help) add(field.id, 'question-help', `${name}: use at most 300 characters of helper text.`)
    if ([minLength, maxLength].some(value => value !== undefined && !(Number.isInteger(value) && value >= 0 && value <= LIMITS.text)) || (minLength ?? 0) > (maxLength ?? LIMITS.text)) add(field.id, 'question-min', `${name}: use lengths from 0 to 6,000, with the minimum no larger than the maximum.`)
    else if (field.id === 'full_name' && ((minLength ?? 2) < 2 || (maxLength ?? 160) > 160)) add(field.id, 'question-min', `${name}: allow 2 to 160 characters.`)
    else if (field.id === 'email' && ((minLength ?? 5) < 5 || (maxLength ?? 254) > 254)) add(field.id, 'question-min', `${name}: allow 5 to 254 characters.`)
    if (min !== undefined && max !== undefined && min > max) add(field.id, 'question-min', `${name}: the smallest value cannot be larger than the largest value.`)
    if (isChoice(field.type) && (options.length < 1 || options.length > LIMITS.options || options.some(option => length(option) < 1 || length(option) > LIMITS.optionLength) || new Set(options.map(option => option.trim().toLowerCase())).size !== options.length)) add(field.id, 'question-options', `${name}: enter 1 to 50 different choices of 1 to 120 characters each.`)
  }
  if (fields.length > LIMITS.fields) problems.push({ message: 'A form can hold at most 40 questions.', target: { tab: 'builder', elementId: 'form-questions' } })
  if (new TextEncoder().encode(JSON.stringify(schema)).length > 60_000) problems.push({ message: 'This form is too large to store. Shorten the choices or helper text.', target: { tab: 'builder', elementId: 'form-questions' } })
  return problems
}
export const parseOptions = (value: string) => value.split('\n').map(option => option.trim()).filter(Boolean)
export type Answer = string | readonly string[] | boolean | undefined
export function isShown(field: FormFieldDefinition, answers: Readonly<Record<string, Answer>>) {
  if (!field.visible) return false
  if (!field.condition) return true
  const answer = answers[field.condition.fieldId]
  return Array.isArray(answer) ? answer.includes(field.condition.value) : answer === field.condition.value
}
export const sameQuestions = (a: FormSchema, b: FormSchema) => { const strip = (schema: FormSchema) => { const { fields, sections } = normalize(schema); return stable({ fields, sections }) }; return strip(a) === strip(b) }
/** jsonb does not keep key order, so compare with sorted keys. */
function stable(value: unknown): string { return Array.isArray(value) ? `[${value.map(stable).join()}]` : value && typeof value === 'object' ? `{${Object.entries(value).filter(([, item]) => item !== undefined).sort(([a], [b]) => a < b ? -1 : 1).map(([key, item]) => `${key}:${stable(item)}`).join()}}` : JSON.stringify(value) }
