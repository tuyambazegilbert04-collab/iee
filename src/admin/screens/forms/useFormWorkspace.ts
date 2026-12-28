import { useCallback, useMemo, useState } from 'react'
import { useSubmit } from '../../data/operation'
import { useResource } from '../../data/resource'
import type { FormAction, FormSchema, FormService, FormSettings, StaffForm } from '../../services/forms'
import { normalize, sameQuestions } from './rules'
export interface FormValues { settings: FormSettings; schema: FormSchema }
interface Draft extends FormValues { id: string; base: number | null; initial: FormValues; committed: boolean }
export const settingsOf = (form: StaffForm): FormSettings => ({ title: form.title, slug: form.slug, purpose: form.purpose, description: form.description, visibility: form.visibility, duplicatePolicy: form.duplicatePolicy, maxSubmissions: form.maxSubmissions, opensAt: form.opensAt, closesAt: form.closesAt, retentionDays: form.retentionDays })
const sameSettings = (a: FormSettings, b: FormSettings) => (Object.keys(a) as (keyof FormSettings)[]).every(key => a[key] === b[key])
/** The open form. Questions and settings are saved together, against the revision they were loaded at. */
export function useFormWorkspace(service: FormService, scope: string | null) {
  const { resource, reload } = useResource(service.forms, scope), { pending, failure, submit, clear } = useSubmit()
  const [selected, setSelected] = useState<string | null>(null), [stored, setDraft] = useState<Draft | null>(null)
  const form = useMemo(() => resource.data.find(item => item.id === selected) ?? null, [resource.data, selected])
  const draft = stored && !(stored.committed && form && form.revision !== stored.base) ? stored : null
  const current = useMemo((): FormValues | null => draft ?? (form ? { settings: settingsOf(form), schema: form.schema } : null), [draft, form])
  const dirty = draft !== null && !draft.committed && (!sameSettings(draft.settings, draft.initial.settings) || !sameQuestions(draft.schema, draft.initial.schema))
  const change = useCallback((next: Partial<FormValues>) => setDraft(value => {
    const active = value && !(value.committed && form && form.revision !== value.base) ? value : null
    if (active) return { ...active, ...next }
    if (!form) return value
    const initial = { settings: settingsOf(form), schema: form.schema }
    return { id: form.id, base: form.revision, initial, ...initial, ...next, committed: false }
  }), [form])
  const open = useCallback((next: StaffForm) => { clear(); setDraft(null); setSelected(next.id) }, [clear])
  const create = useCallback((values: FormValues) => { const id = crypto.randomUUID(); clear(); setSelected(id); setDraft({ id, base: null, initial: values, ...values, committed: false }) }, [clear])
  const close = useCallback(() => { clear(); setDraft(null); setSelected(null) }, [clear])
  const isNew = draft !== null && draft.base === null
  const discard = () => { clear(); setDraft(null); if (isNew) setSelected(null) }
  const save = async () => {
    if (!service.saveDraft.available || !current) return false
    const operation = service.saveDraft, id = draft?.id ?? form!.id, base = draft ? draft.base : form!.revision, schema = normalize(current.schema), settings = { ...current.settings, title: current.settings.title.trim(), slug: current.settings.slug.trim(), description: current.settings.description.trim() }
    if (await submit(signal => operation.run({ id, revision: base, settings, schema }, signal)) !== 'committed') return false
    setDraft({ id, base, initial: { settings, schema }, settings, schema, committed: true }); reload(); return true
  }
  const publish = async (privacyNotice: string) => {
    if (!service.publish.available || !form) return false
    const operation = service.publish
    if (await submit(signal => operation.run({ id: form.id, revision: form.revision, privacyNotice }, signal)) !== 'committed') return false
    reload(); return true
  }
  const setStatus = async (target: StaffForm, action: FormAction) => {
    if (!service.setStatus.available) return false
    const operation = service.setStatus
    if (await submit(signal => operation.run({ id: target.id, revision: target.revision, action }, signal)) !== 'committed') return false
    reload(); return true
  }
  return { resource, reload, form, current, dirty, isNew, settling: draft?.committed === true, selectedId: selected ?? undefined, pending, failure, clearFailure: clear, change, open, close, create, discard, save, publish, setStatus }
}
export type FormWorkspace = ReturnType<typeof useFormWorkspace>
