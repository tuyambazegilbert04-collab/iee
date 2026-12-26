import type { ReactNode } from 'react'
export interface RecordColumn<T> { key: string; label: string; render: (row: T) => ReactNode }
/** Approved Batch 01 record list: a table on wide screens, labelled records at 768px and below. The first column is the record title. */
export function RecordTable<T extends { id: string }>({ caption, rows, columns, actions, selectedId }: { caption: string; rows: readonly T[]; columns: readonly RecordColumn<T>[]; actions?: (row: T) => ReactNode; selectedId?: string }) {
  return <div className="admin-card admin-records"><div className="admin-records__scroll"><table><caption className="sr-only">{caption}</caption>
    <thead><tr>{columns.map(column => <th key={column.key} scope="col">{column.label}</th>)}{actions && <th scope="col"><span className="sr-only">Actions</span></th>}</tr></thead>
    <tbody>{rows.map(row => <tr key={row.id} data-selected={row.id === selectedId || undefined}>{columns.map((column, i) => i === 0 ? <th key={column.key} scope="row">{column.render(row)}</th> : <td key={column.key}><span className="admin-mobile-label" aria-hidden="true">{column.label}: </span>{column.render(row)}</td>)}{actions && <td className="admin-records__actions">{actions(row)}</td>}</tr>)}</tbody>
  </table></div></div>
}
export function DetailList({ items }: { items: readonly { label: string; value: ReactNode }[] }) {
  return <dl className="admin-details">{items.map(item => <div key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}</dl>
}
export function RecordStatus({ tone, children }: { tone: 'live' | 'info' | 'warning' | 'off'; children: ReactNode }) { return <span className={`admin-status admin-status--${tone}`}>{children}</span> }
export function GuardNote({ children }: { children: ReactNode }) { return <div className="admin-guard">{children}</div> }
export function TaskButton({ title, hint, blocked, onClick }: { title: string; hint: string; blocked?: string | false; onClick: () => void }) {
  return <li><button type="button" className="admin-task" disabled={Boolean(blocked)} onClick={onClick}><span><strong>{title}</strong><small>{blocked || hint}</small></span><span aria-hidden="true">›</span></button></li>
}
