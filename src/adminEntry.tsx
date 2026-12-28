// Production administration entry. main.tsx imports it only when VITE_ADMIN_ENABLED is 'true' at build time.
import { useEffect, useMemo, useState } from 'react'
import { StaffGate } from './admin/StaffGate'
import type { AccessSnapshot } from './admin/auth/access'
import { unconfiguredAdapter } from './admin/data/resource'
import { resolveLiveAccess } from './admin/live/access'
import { createLiveAttendance } from './admin/live/attendance'
import { createLiveAuth } from './admin/live/auth'
import type { LiveAuthClient } from './admin/live/auth'
import type { LiveClient } from './admin/live/client'
import { createLiveForms, createLiveRecords } from './admin/live/institutional'
import { createLivePeople } from './admin/live/people'
import { createLiveSubmissions } from './admin/live/submissions'
import { createLiveSettings } from './admin/live/settings'
import { MotionProvider } from './admin/motion/MotionProvider'
import { supabase } from './lib/supabase'
const publicSite = import.meta.env.VITE_PUBLIC_CONTENT_ENABLED === 'true'
const unconfiguredClient: LiveClient = {
  from: () => { throw new Error('Administration backend is not configured') },
  rpc: () => { throw new Error('Administration backend is not configured') },
  functions: { invoke: () => { throw new Error('Administration backend is not configured') } },
}
function saveFile(name: string, content: string) {
  // The byte-order mark keeps accented names intact in spreadsheet applications.
  const url = URL.createObjectURL(new Blob(['\uFEFF', content], { type: 'text/csv;charset=utf-8' })), link = document.createElement('a')
  link.href = url; link.download = name; link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
const auth = supabase ? createLiveAuth(supabase as unknown as LiveClient, supabase.auth as unknown as LiveAuthClient) : null
export function Component() {
  const [access, setAccess] = useState<AccessSnapshot>(supabase ? { status: 'resolving' } : { status: 'signed-out', message: 'The administration backend is not configured. No data was requested.' })
  const services = useMemo(() => {
    // The generated client is wider than the slice the adapters use.
    const client = (supabase as unknown as LiveClient | null) ?? unconfiguredClient
    return { overview: unconfiguredAdapter, people: createLivePeople(client, saveFile), settings: createLiveSettings(client),
      website: createLiveRecords(client, ['news', 'project', 'research', 'community', 'term', 'officer', 'opportunity', 'resource'], publicSite), events: createLiveRecords(client, ['event'], publicSite), forms: createLiveForms(client), attendance: createLiveAttendance(client, saveFile), submissions: createLiveSubmissions(client, saveFile) }
  }, [])
  useEffect(() => {
    if (!supabase) return
    const client = supabase
    let controller = new AbortController(), timer: ReturnType<typeof setTimeout> | undefined
    const refresh = () => {
      controller.abort(); const current = controller = new AbortController()
      resolveLiveAccess(client as unknown as LiveClient, client.auth, current.signal).catch((): AccessSnapshot => ({ status: 'restricted', message: 'Staff access could not be verified. No protected data was requested.' })).then(next => { if (!current.signal.aborted) setAccess(next) })
    }
    // Supabase holds its auth lock during this callback, so query on the next task.
    const { data } = client.auth.onAuthStateChange(() => { clearTimeout(timer); timer = setTimeout(refresh, 0) })
    refresh()
    return () => { data.subscription.unsubscribe(); clearTimeout(timer); controller.abort() }
  }, [])
  return <MotionProvider mode="normal"><StaffGate access={access} auth={auth} services={services} /></MotionProvider>
}
