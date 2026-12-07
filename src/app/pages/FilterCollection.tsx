import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { Button, EmptyState } from '../../components/ui'

export interface CollectionItem { readonly id: string; readonly title: string; readonly summary: string; readonly category: string }

export function FilterCollection<T extends CollectionItem>({ items, children }: { items: readonly T[]; children: (items: readonly T[]) => ReactNode }) {
  const [params,setParams]=useSearchParams()
  const query=params.get('q')??''
  const category=params.get('category')??'all'
  const categories=[...new Set(items.map(item=>item.category))]
  const terms=query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean)
  const filtered=items.filter(item=>(category==='all'||item.category===category)&&terms.every(term=>`${item.title} ${item.summary} ${item.category}`.toLocaleLowerCase().includes(term)))
  return <>
    <form key={params.toString()} className="interior-filter" role="search" onSubmit={event=>{
      event.preventDefault();const data=new FormData(event.currentTarget);const next=new URLSearchParams()
      const q=String(data.get('q')??'').trim();const c=String(data.get('category')??'all')
      if(q)next.set('q',q);if(c!=='all')next.set('category',c);setParams(next)
    }}>
      <label>Search this collection<input type="search" name="q" defaultValue={query} maxLength={160} /></label>
      <label>Category<select name="category" defaultValue={category}><option value="all">All categories</option>{category!=='all'&&!categories.includes(category)&&<option value={category}>Unavailable category</option>}{categories.map(value=><option key={value} value={value}>{value}</option>)}</select></label>
      <Button type="submit">Apply filters</Button>
      <Button type="button" onClick={()=>setParams({})}>Reset filters</Button>
    </form>
    <p role="status" className="interior-results" data-list-count>{filtered.length} of {items.length} items</p>
    {filtered.length?children(filtered):<EmptyState title="No matching items" description="Try a different search or reset the filters to see the full collection." />}
  </>
}
