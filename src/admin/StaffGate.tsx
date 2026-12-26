import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { AdminApp } from './AdminApp'
import type { AdminServices } from './AdminApp'
import type { AccessSnapshot } from './auth/access'
import { AcceptInvitation, MfaStep, SignIn } from './screens/auth/Auth'
import type { StaffAuth } from './services/auth'
/** Sign-in, MFA and invitation acceptance in front of the administration. Skipping MFA grants nothing: the database still refuses aal1. */
export function StaffGate({ access, auth, services, basePath = '/admin' }: { access: AccessSnapshot; auth: StaffAuth | null; services: AdminServices; basePath?: string }) {
  const { pathname } = useLocation(), navigate = useNavigate(), [skipped, setSkipped] = useState<string | null>(null)
  if (!auth) return <AdminApp access={access} services={services} basePath={basePath} />
  const signOut = async () => { await auth.signOut(); setSkipped(null) }
  if (pathname.replace(/\/+$/, '') === `${basePath}/accept-invitation`) return <AcceptInvitation access={access} auth={auth} basePath={basePath} onSignOut={signOut} onDone={() => navigate(basePath, { replace: true })} />
  if (access.status === 'signed-out') return <SignIn access={access} auth={auth} basePath={basePath} />
  if (access.status === 'active' && access.aal === 'aal1' && skipped !== access.identity) return <MfaStep key={access.identity} access={access} auth={auth} basePath={basePath} onSignOut={signOut} onSkip={() => setSkipped(access.identity)} />
  return <AdminApp access={access} services={services} basePath={basePath} onSignOut={signOut} onVerify={() => setSkipped(null)} />
}
