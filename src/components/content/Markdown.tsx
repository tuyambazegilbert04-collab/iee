import type { ReactNode } from 'react'
/** Approved Markdown only: headings, bold, italic, links, lists and quotes. It builds React elements, so stored text can never become HTML or script. */
const INLINE = /\*\*(?=\S)(.+?)\*\*|\*(?=\S)([^*\n]+?)\*|_(?=\S)([^_\n]+?)_(?!\w)|\[([^\]\n]+)\]\((https:\/\/[^\s()]+|\/(?!\/)[^\s()]*)\)/
function inline(text: string): ReactNode[] {
  const out: ReactNode[] = []
  for (let rest = text, key = 0; rest;) {
    const found = INLINE.exec(rest)
    if (!found) { out.push(rest); break }
    const [whole, bold, starred, underscored, label, href] = found, italic = starred ?? underscored
    if (found.index) out.push(rest.slice(0, found.index))
    if (bold) out.push(<strong key={key++}>{inline(bold)}</strong>)
    else if (italic) out.push(<em key={key++}>{inline(italic)}</em>)
    else out.push(<a key={key++} href={href} {...(href.startsWith('https:') ? { rel: 'noopener noreferrer' } : {})}>{label}</a>)
    rest = rest.slice(found.index + whole.length)
  }
  return out
}
const BULLET = /^\s*[-*]\s+/, NUMBER = /^\s*\d+[.)]\s+/, QUOTE = /^\s*>\s?/, HEADING = /^\s*(#{1,6})\s+/
const starts = (line: string) => BULLET.test(line) || NUMBER.test(line) || QUOTE.test(line) || HEADING.test(line)
/** Headings start at the given level so a body never outranks the title above it. */
export function Markdown({ source, level = 2 }: { source: string; level?: 2 | 3 }) {
  const lines = source.replaceAll('\r', '').split('\n'), blocks: ReactNode[] = []
  for (let i = 0; i < lines.length;) {
    const line = lines[i], heading = HEADING.exec(line)
    if (!line.trim()) { i++; continue }
    if (heading) {
      const Tag = `h${Math.min(6, Math.max(level, heading[1].length + level - 2))}` as 'h2'
      blocks.push(<Tag key={i}>{inline(line.slice(heading[0].length).replace(/\s+#+\s*$/, ''))}</Tag>); i++; continue
    }
    const start = i, take = (mark: RegExp) => { const found: string[] = []; while (i < lines.length && mark.test(lines[i])) found.push(lines[i++].replace(mark, '')); return found }
    if (QUOTE.test(line)) { blocks.push(<blockquote key={start}><p>{inline(take(QUOTE).join(' '))}</p></blockquote>); continue }
    if (BULLET.test(line)) { blocks.push(<ul key={start}>{take(BULLET).map((item, n) => <li key={n}>{inline(item)}</li>)}</ul>); continue }
    if (NUMBER.test(line)) { blocks.push(<ol key={start}>{take(NUMBER).map((item, n) => <li key={n}>{inline(item)}</li>)}</ol>); continue }
    const paragraph = [lines[i++]]
    while (i < lines.length && lines[i].trim() && !starts(lines[i])) paragraph.push(lines[i++])
    blocks.push(<p key={start}>{inline(paragraph.join(' '))}</p>)
  }
  return <>{blocks}</>
}
