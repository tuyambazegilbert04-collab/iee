import { useState } from 'react'
import { RecordTable } from '../../components/Records'
import { ResourceBoundary } from '../../components/States'
import type { Resource } from '../../data/resource'
import { CONSENT } from '../../services/recordKinds'
import type { ContentRecord, HistoryEntry, RecordValues } from '../../services/records'
import type { FieldSpec } from './fields'
import { moment, roleName, statusLabels } from './lifecycle'
/** A stored value as an officer reads it. */
function shown(spec: FieldSpec, values: RecordValues) {
  const value = values[spec.key]
  if (spec.control === 'flag') return value === true ? 'Yes' : 'No'
  if (typeof value !== 'string' || value === '') return 'Empty'
  return spec.control === 'time' ? value.replace('T', ', ') : spec.options?.find(option => option.value === value)?.label ?? value
}
/** Stored versions compared field by field, and every reason given for a return to draft. */
export function History({ resource, retry, record, fields, keeps }: { resource: Resource<HistoryEntry>; retry: () => void; record: ContentRecord; fields: readonly FieldSpec[]; keeps: boolean }) {
  const versions = resource.data.filter(item => item.type === 'version' && item.values), returns = resource.data.filter(item => item.type === 'returned')
  const [picked, setPicked] = useState(''), [against, setAgainst] = useState('')
  const left = versions.find(item => item.id === picked) ?? versions[0], right = versions.find(item => item.id === against && item.id !== left?.id), rightValues = right?.values ?? record.values
  const name = (item: HistoryEntry) => `Version ${item.version} · ${statusLabels[item.status]} · ${moment(item.at).replace(' (Kigali time)', '')}`
  const changes = left ? fields.filter(spec => spec.key !== CONSENT).map(spec => ({ id: spec.key, label: spec.label, before: shown(spec, left.values!), after: shown(spec, rightValues) })).filter(row => row.before !== row.after) : []
  return <ResourceBoundary status={resource.status === 'empty' ? 'populated' : resource.status} denial={resource.denial} retry={retry}>
    <section className="b2-history" aria-labelledby="history-versions"><h3 id="history-versions">Stored versions</h3>
      {left ? <><div className="admin-pair">
        <div className="admin-field"><label htmlFor="history-version">Version</label><select id="history-version" value={left.id} onChange={event => setPicked(event.target.value)}>{versions.map(item => <option key={item.id} value={item.id}>{name(item)}</option>)}</select></div>
        <div className="admin-field"><label htmlFor="history-against">Compare with</label><select id="history-against" value={right?.id ?? ''} onChange={event => setAgainst(event.target.value)}><option value="">Current record ({statusLabels[record.status].toLowerCase()})</option>{versions.filter(item => item.id !== left.id).map(item => <option key={item.id} value={item.id}>{name(item)}</option>)}</select></div></div>
        <p className="admin-help" role="status">{changes.length ? `${changes.length} ${changes.length === 1 ? 'field differs' : 'fields differ'}.` : 'The fields are the same in both.'}</p>
        {changes.length > 0 && <div className="b2-compare"><RecordTable caption="Fields that differ" rows={changes} columns={[{ key: 'field', label: 'Field', render: row => row.label }, { key: 'before', label: `Version ${left.version}`, render: row => <span className="b2-compare__value">{row.before}</span> }, { key: 'after', label: right ? `Version ${right.version}` : 'Current record', render: row => <span className="b2-compare__value">{row.after}</span> }]} /></div>}
        <p className="admin-help">Unsaved changes are not included. An earlier version cannot be restored automatically: copy its text into the editor.</p></>
        : <p className="admin-help">{keeps ? 'No versions yet. One is stored when this record is approved, published, updated while public or archived.' : 'This record type keeps no versions. Changes are recorded in the audit log.'}</p>}
    </section>
    <section className="b2-history" aria-labelledby="history-returns"><h3 id="history-returns">Returns to draft</h3>
      {returns.length ? <ul className="b2-returns">{returns.map(item => <li key={item.id}><p className="b2-reason">{item.reason}</p><p className="admin-help">{moment(item.at)}{item.role && ` · ${roleName(item.role)}`} · was {statusLabels[item.status].toLowerCase()}</p></li>)}</ul> : <p className="admin-help">No reviewer has returned this record to draft.</p>}
    </section>
  </ResourceBoundary>
}
