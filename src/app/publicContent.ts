import { useEffect, useState } from 'react'
// Published database records for public pages. routes.tsx includes this only when VITE_PUBLIC_CONTENT_ENABLED is 'true'.
interface Base { id: string; slug: string; published_at: string }
export interface Article extends Base { title: string; summary: string; label: string; body: string | null; detail: boolean; links: readonly { href: string; label: string }[] }
export interface PublicEvent extends Base { title: string; summary: string; body_md: string | null; has_detail_page: boolean; category: string; host_campus: string | null; temporal_kind: string; starts_at: string | null; ends_at: string | null; venue_name: string; format: 'in_person' | 'online' | 'hybrid'; online_url: string | null; registration_mode: string; external_registration_url: string | null }
export interface Community extends Base { name: string; tier_badge_label: string; summary: string; body_md: string | null; external_url: string | null; cta_label: string }
export interface Opportunity extends Base { name: string; category: string; summary: string; external_url: string; eligibility_note: string | null; deadline_at: string | null }
export interface Resource extends Base { anchor_id: string; title: string; category: string; summary: string; external_url: string | null }
export interface Term extends Base { label: string; is_current: boolean; term_start: string | null; term_end: string | null }
export interface Officer { id: string; term_id: string; role_title: string; full_name: string | null; campus_or_college: string | null; academic_department: string | null; public_email: string | null; responsibility_summary: string }
/** Reads only the public views: the database returns published records and nothing else. No session or staff code is involved. */
export async function readPublic<T>(view: string, query: string, signal: AbortSignal): Promise<readonly T[]> {
  const url = import.meta.env.VITE_SUPABASE_URL, key = import.meta.env.VITE_SUPABASE_ANON_KEY
  if (!url || !key) throw new Error('Public content is not configured')
  const response = await fetch(`${url}/rest/v1/${view}?${query}`, { headers: { apikey: key }, signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]) })
  const rows: unknown = response.ok ? await response.json() : null
  if (!Array.isArray(rows)) throw new Error('Public content is unavailable')
  return rows
}
export type Loaded<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T }
export function usePublic<T>(load: (signal: AbortSignal) => Promise<T>, key: string): Loaded<T> & { retry: () => void } {
  const [attempt, setAttempt] = useState(0), current = `${key}:${attempt}`, [state, setState] = useState<{ key: string; value: Loaded<T> }>({ key: '', value: { status: 'loading' } })
  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal).then(data => { if (!controller.signal.aborted) setState({ key: current, value: { status: 'ready', data } }) }, () => { if (!controller.signal.aborted) setState({ key: current, value: { status: 'error' } }) })
    return () => controller.abort()
    // `key` names the request, so an unstable `load` function does not restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current])
  return { ...(state.key === current ? state.value : { status: 'loading' as const }), retry: () => setAttempt(value => value + 1) }
}
type ArticleRow = Base & { title: string; excerpt?: string; summary?: string; category?: string; technical_domain?: string; entry_type?: string; body_md: string | null; has_detail_page: boolean; repository_url?: string | null; demo_url?: string | null; external_url?: string | null }
export type ArticleKind = 'news' | 'projects' | 'research'
export const articleKinds: Record<ArticleKind, { view: string; columns: string; heading: string }> = {
  news: { view: 'news_articles_public_v', columns: 'excerpt,category', heading: 'Latest news' }, projects: { view: 'projects_public_v', columns: 'summary,technical_domain,repository_url,demo_url', heading: 'Student projects' }, research: { view: 'research_entries_public_v', columns: 'summary,entry_type,external_url', heading: 'Research entries' },
}
const entryLabels: Record<string, string> = { reading_guide: 'Reading guide', standards_brief: 'Standards brief', verified_student_publication: 'Verified student publication' }
const secure = (href: string | null | undefined, label: string) => href?.startsWith('https://') ? [{ href, label }] : []
export async function readArticles(kind: ArticleKind, signal: AbortSignal, slug?: string): Promise<readonly Article[]> {
  const { view, columns } = articleKinds[kind], query = `select=id,slug,title,published_at,has_detail_page,body_md,${columns}&order=published_at.desc&limit=60${slug ? `&slug=eq.${encodeURIComponent(slug)}` : ''}`
  return (await readPublic<ArticleRow>(view, query, signal)).map(row => ({ id: row.id, slug: row.slug, published_at: row.published_at, title: row.title, summary: row.excerpt ?? row.summary ?? '', label: row.category ?? row.technical_domain ?? entryLabels[row.entry_type ?? ''] ?? '', body: row.body_md, detail: row.has_detail_page, links: [...secure(row.repository_url, 'Project repository'), ...secure(row.demo_url, 'Project demonstration'), ...secure(row.external_url, 'Read the source')] }))
}
export const eventColumns = 'id,slug,title,summary,body_md,has_detail_page,category,host_campus,temporal_kind,starts_at,ends_at,venue_name,format,online_url,registration_mode,external_registration_url,published_at'
