import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { Button, EmptyState } from '../../components/ui'

export interface CollectionItem {
  readonly id: string
  readonly title: string
  readonly summary: string
  readonly category: string
}

export function FilterCollection<T extends CollectionItem>({
  items,
  children,
}: {
  items: readonly T[]
  children: (items: readonly T[]) => ReactNode
}) {
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const category = params.get('category') ?? 'all'
  const fieldId = useId()
  const form = useRef<HTMLFormElement>(null)
  const categories = [...new Set(items.map(item => item.category))]

  // Keep drafts stable during typing while restoring committed values on history traversal.
  useLayoutEffect(() => {
    const input = form.current?.querySelector('input')
    const select = form.current?.querySelector('select')
    if (input) input.value = query
    if (select) select.value = category
  }, [query, category])

  const terms = query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean)
  const filtered = items.filter(item =>
    (category === 'all' || item.category === category) &&
    terms.every(term => `${item.title} ${item.summary} ${item.category}`.toLocaleLowerCase().includes(term)),
  )

  function resetFilters() {
    const input = form.current?.querySelector('input')
    const select = form.current?.querySelector('select')
    if (input) {
      input.value = ''
      input.focus()
    }
    if (select) select.value = 'all'
    setParams({})
  }

  return <>
    <form ref={form} className="interior-filter" role="search" onSubmit={event => {
      event.preventDefault()
      const data = new FormData(event.currentTarget)
      const next = new URLSearchParams()
      const q = String(data.get('q') ?? '').trim()
      const c = String(data.get('category') ?? 'all')
      if (q) next.set('q', q)
      if (c !== 'all') next.set('category', c)
      setParams(next)
    }}>
      <div className="interior-filter__field">
        <label htmlFor={`${fieldId}-query`}>Search this collection</label>
        <input id={`${fieldId}-query`} type="search" name="q" defaultValue={query} maxLength={160} />
      </div>
      <div className="interior-filter__field">
        <label htmlFor={`${fieldId}-category`}>Category</label>
        <select id={`${fieldId}-category`} name="category" defaultValue={category}>
          <option value="all">All categories</option>
          {category !== 'all' && !categories.includes(category) && <option value={category}>Unavailable category</option>}
          {categories.map(value => <option key={value} value={value}>{value}</option>)}
        </select>
      </div>
      <Button type="submit">Apply filters</Button>
      <Button type="button" onClick={resetFilters}>Reset filters</Button>
    </form>
    <p role="status" className="interior-results" data-list-count>{filtered.length} of {items.length} items</p>
    {filtered.length ? children(filtered) : <EmptyState title="No matching items" description="Try a different search or reset the filters to see the full collection." />}
  </>
}
