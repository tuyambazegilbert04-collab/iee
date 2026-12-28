import { useRef, useState } from 'react'
interface Choice { id: string; label: string; all: string; value: string; options: Readonly<Record<string, string>>; onChange: (value: string) => void }
interface DateLimit { id: string; label: string; value: string; min?: string; max?: string; onChange: (value: string) => void }
/** Search and state filters above a record list. They apply together, as the officer types. */
export function ListFilter({ label, searchId, searchLabel, query, onQuery, choices, dates = [], shown, total }: { label: string; searchId: string; searchLabel: string; query: string; onQuery: (value: string) => void; choices: readonly Choice[]; dates?: readonly DateLimit[]; shown: number; total: number }) {
  const [open, setOpen] = useState(false), search = useRef<HTMLInputElement>(null), toggle = useRef<HTMLButtonElement>(null)
  const active = query.trim() !== '' || [...choices, ...dates].some(item => item.value !== ''), count = active ? `${shown} of ${total} shown` : ''
  // The reset button disappears with the filters, so focus moves to a control that stays.
  const reset = () => { onQuery(''); [...choices, ...dates].forEach(item => item.onChange('')); (toggle.current?.checkVisibility() && !open ? toggle : search).current?.focus() }
  return <div className="admin-card admin-filter" data-open={open}>
    <button ref={toggle} type="button" className="admin-filter__toggle" aria-expanded={open} onClick={() => setOpen(!open)}>Filters <span aria-hidden="true">{open ? '▴' : '▾'}</span></button>
    <form className="admin-filter__fields" role="search" aria-label={label} onSubmit={event => event.preventDefault()}>
      <div className="admin-field"><label htmlFor={searchId}>{searchLabel}</label><input ref={search} id={searchId} type="search" value={query} onChange={event => onQuery(event.target.value)} /></div>
      {choices.map(item => <div key={item.id} className="admin-field"><label htmlFor={item.id}>{item.label}</label><select id={item.id} value={item.value} onChange={event => item.onChange(event.target.value)}><option value="">{item.all}</option>{Object.entries(item.options).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></div>)}
      {dates.length > 0 && <div className="b2-dates">{dates.map(item => <div key={item.id} className="admin-field"><label htmlFor={item.id}>{item.label}</label><input id={item.id} type="date" value={item.value} min={item.min || undefined} max={item.max || undefined} onChange={event => item.onChange(event.target.value)} /></div>)}</div>}
    </form>
    {/* The live region stays mounted: one that appears together with its text is often not announced. */}
    <span className="sr-only" role="status">{count}</span>
    {active && <div className="admin-filter__active"><span className="admin-help" aria-hidden="true">{count}</span><button type="button" onClick={reset}>Reset filters</button></div>}
  </div>
}
