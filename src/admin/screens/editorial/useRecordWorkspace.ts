import { useCallback, useMemo, useState } from 'react'
import { useSubmit } from '../../data/operation'
import { useResource } from '../../data/resource'
import type { ContentRecord, FieldValue, PublicationStatus, RecordKind, RecordService, RecordValues } from '../../services/records'
import { transitionTarget } from './lifecycle'
import type { Transition } from './lifecycle'
interface Draft { id: string; kind: RecordKind; /** Revision these values started from; null for a new record. */ base: string | null; initial: RecordValues; values: RecordValues; /** The server accepted this draft; it is dropped once the reloaded record arrives. */ committed: boolean }
const same = (a: RecordValues, b: RecordValues) => [...new Set([...Object.keys(a), ...Object.keys(b)])].every(key => (a[key] ?? '') === (b[key] ?? ''))
export interface Workspace {
  resource: ReturnType<typeof useResource<ContentRecord>>['resource']; reload: () => void; available: boolean
  record: ContentRecord | null; kind: RecordKind | null; values: RecordValues | null; isNew: boolean; dirty: boolean; settling: boolean; selectedId: string | undefined
  pending: boolean; failure: ReturnType<typeof useSubmit>['failure']
  open: (record: ContentRecord) => void; create: (kind: RecordKind, initial: RecordValues) => void; change: (updates: Readonly<Record<string, FieldValue>>) => void; discard: () => void; close: () => void; clearFailure: () => void
  commit: (transition: Transition, reason?: string) => Promise<boolean>
}
/** One open record at a time. Unsaved values are kept through failed saves and dropped only when saved or discarded. */
export function useRecordWorkspace(service: RecordService, scope: string | null): Workspace {
  const { resource, reload } = useResource(service.records, scope), { pending, failure, submit, clear } = useSubmit()
  const [selected, setSelected] = useState<string | null>(null), [stored, setDraft] = useState<Draft | null>(null)
  const record = useMemo(() => resource.data.find(item => item.id === selected) ?? null, [resource.data, selected])
  // A committed draft stays visible until the reloaded record replaces it, so the editor never flashes old values.
  const draft = stored && !(stored.committed && record && record.revision !== stored.base) ? stored : null
  const values = draft?.values ?? record?.values ?? null, isNew = draft !== null && draft.base === null
  const dirty = draft !== null && !draft.committed && !same(draft.values, draft.initial)
  const open = useCallback((next: ContentRecord) => { clear(); setDraft(null); setSelected(next.id) }, [clear])
  const create = useCallback((kind: RecordKind, initial: RecordValues) => { const id = crypto.randomUUID(); clear(); setSelected(id); setDraft({ id, kind, base: null, initial, values: initial, committed: false }) }, [clear])
  const change = (updates: Readonly<Record<string, FieldValue>>) => {
    if (draft) setDraft({ ...draft, values: { ...draft.values, ...updates } })
    else if (record) setDraft({ id: record.id, kind: record.kind, base: record.revision, initial: record.values, values: { ...record.values, ...updates }, committed: false })
  }
  const discard = () => { clear(); setDraft(null); if (isNew) setSelected(null) }
  const commit = async (transition: Transition, reason?: string) => {
    if (!service.save.available || !values) return false
    const save = service.save, kind = draft?.kind ?? record!.kind, id = draft?.id ?? record!.id
    // Withdrawing, returning and archiving change the state only, so they always use the stored values.
    const sent = ['withdraw', 'return', 'archive'].includes(transition) && record ? record.values : values
    const status: PublicationStatus = transition === 'save' ? record?.status ?? 'draft' : transitionTarget[transition], base = draft ? draft.base : record!.revision
    if (await submit(signal => save.run({ kind, id, revision: base, values: sent, status, reason }, signal)) !== 'committed') return false
    setDraft({ id, kind, base, initial: sent, values: sent, committed: true }); reload(); return true
  }
  return { resource, reload, available: service.save.available, record, kind: draft?.kind ?? record?.kind ?? null, values, isNew, dirty, settling: draft?.committed === true, selectedId: selected ?? undefined, pending, failure, open, create, change, discard, close: () => { clear(); setDraft(null); setSelected(null) }, clearFailure: clear, commit }
}
