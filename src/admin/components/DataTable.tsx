import { useId, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useAdminMotion } from '../motion/useAdminMotion'
import { Button } from '../../components/ui'
export interface Column<T> { key: string; label: string; value: (row: T) => string; render?: (row: T) => ReactNode }
function TableContent<T extends { id: string }>({ rows, columns, caption, scope, onReview }: { rows: readonly T[]; columns: readonly Column<T>[]; caption: string; scope: string; onReview: (ids: readonly string[]) => void }) {
  const [query, setQuery] = useState(''), [filter, setFilter] = useState(''), [sort, setSort] = useState({ key: columns[0].key, direction: 1 }), [page, setPage] = useState(0), [selected, setSelected] = useState<string[]>([])
  const id = useId(), size = 3, root = useRef<HTMLElement>(null)
  useAdminMotion(root, `${scope}:${filter}:${page}:${sort.key}:${sort.direction}`, 'content')
  const filtered = useMemo(() => {
    const col = columns.find(c => c.key === sort.key) ?? columns[0]
    return rows.filter(row => columns.some(c => c.value(row).toLowerCase().includes(filter.toLowerCase()))).toSorted((a, b) => sort.direction * col.value(a).localeCompare(col.value(b)))
  }, [rows, columns, filter, sort])
  const shown = filtered.slice(page * size, (page + 1) * size)
  return <section ref={root} className="admin-table-region" aria-label={caption}>
    <form className="admin-filters" onSubmit={e => { e.preventDefault(); setFilter(query); setPage(0); setSelected([]) }}><label htmlFor={id}>Filter records</label><input id={id} type="search" value={query} onChange={e => setQuery(e.target.value)} /><label>Sort records<select aria-label="Sort records" value={`${sort.key}:${sort.direction}`} onChange={e => { const [key, direction] = e.target.value.split(':'); setPage(0); setSelected([]); setSort({ key, direction: Number(direction) }) }}>{columns.flatMap(c => [<option key={`${c.key}:1`} value={`${c.key}:1`}>{c.label} ascending</option>, <option key={`${c.key}:-1`} value={`${c.key}:-1`}>{c.label} descending</option>])}</select></label><Button type="submit" size="compact">Apply filter</Button><Button size="compact" onClick={() => { setQuery(''); setFilter(''); setPage(0); setSelected([]) }}>Reset filters</Button></form>
    <p role="status">{filtered.length} records · {selected.length} selected{filter && <> · Filter: {filter}</>}</p>
    {filtered.length ? <div className="admin-table-scroll" role="region" aria-label={`${caption} table`} tabIndex={0}><table><caption>{caption}</caption><thead><tr><th scope="col">Select</th>{columns.map(c => <th key={c.key} scope="col" aria-label={c.label} aria-sort={sort.key === c.key ? sort.direction === 1 ? 'ascending' : 'descending' : 'none'}><button type="button" onClick={() => { setPage(0); setSelected([]); setSort({ key: c.key, direction: sort.key === c.key ? -sort.direction : 1 }) }}>Sort by {c.label}</button></th>)}<th scope="col">Action</th></tr></thead><tbody>{shown.map(row => <tr key={row.id} data-reveal><td><label className="admin-selection"><input type="checkbox" aria-label={`Select ${columns[0].value(row)}`} checked={selected.includes(row.id)} onChange={e => setSelected(e.target.checked ? [...selected, row.id] : selected.filter(s => s !== row.id))} /></label></td>{columns.map(c => <td key={c.key} data-label={c.label}><span className="admin-mobile-label" aria-hidden="true">{c.label}: </span>{c.render ? c.render(row) : c.value(row)}</td>)}<td><Button size="compact" onClick={() => onReview([row.id])}>Review {columns[0].value(row)}</Button></td></tr>)}</tbody></table></div> : <p role="status">No matching records. Reset filters to restore this collection.</p>}
    <div className="admin-pagination"><Button size="compact" disabled={page === 0} onClick={() => { setPage(page - 1); setSelected([]) }}>Previous</Button><span>Page {page + 1} of {Math.max(1, Math.ceil(filtered.length / size))}</span><Button size="compact" disabled={(page + 1) * size >= filtered.length} onClick={() => { setPage(page + 1); setSelected([]) }}>Next</Button><Button size="compact" disabled={!selected.length} onClick={() => onReview(selected)}>Review selected</Button></div>
  </section>
}

export function DataTable<T extends { id: string }>(props: Parameters<typeof TableContent<T>>[0]) { return <TableContent key={props.scope + props.rows.map(row => row.id).join('|')} {...props} /> }
