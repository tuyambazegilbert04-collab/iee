import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link } from 'react-router'
import type { AccessSnapshot } from '../../auth/access'
import { ErrorSummary, FormField } from '../../components/Forms'
import { GuardNote } from '../../components/Records'
import { useSubmit } from '../../data/operation'
import type { MfaEnrolment, StaffAuth } from '../../services/auth'
import { AdminShell } from '../../shell/AdminShell'
import { Button, LoadingState } from '../../../components/ui'
import { emailError } from '../people/rules'
import { codeError, invitationToken, passwordError } from './rules'
type Errors = readonly { fieldId: string; message: string }[]
interface FrameProps { access: AccessSnapshot; basePath: string; onSignOut?: () => Promise<void>; title: string; introduction: string; aside: string; children: ReactNode }
function Frame({ access, basePath, onSignOut, title, introduction, aside, children }: FrameProps) {
  // No hub links before sign-in and MFA are finished: they would only lead back here.
  return <AdminShell access={access.status === 'active' ? { ...access, hubs: [] } : access} basePath={basePath} onSignOut={onSignOut} page={{ title }} introduction={introduction} tasks={<p>{aside}</p>}><div className="admin-auth-page"><section className="admin-card admin-auth" aria-label={title}>{children}</section></div></AdminShell>
}
/** `done` keeps the button busy between a confirmed step and the refreshed access that replaces this screen. */
function AuthForm({ validate, run, label, busy, children, onDone }: { validate: () => Errors; run: (signal: AbortSignal) => Promise<void>; label: string; busy: string; children: (error: (id: string) => string | undefined) => ReactNode; onDone?: () => void }) {
  const [errors, setErrors] = useState<Errors>([]), [attempt, setAttempt] = useState(0), [done, setDone] = useState(false), { pending, failure, submit, clear } = useSubmit()
  const onSubmit = async (event: FormEvent) => {
    event.preventDefault(); if (pending || done) return
    const found = validate(); setErrors(found); setAttempt(value => value + 1); if (found.length) { clear(); return }
    const outcome = await submit(run); setAttempt(value => value + 1)
    if (outcome === 'committed') { setDone(true); onDone?.() }
  }
  return <form className="admin-form" onSubmit={onSubmit} noValidate aria-busy={pending || done} onChange={() => { if (errors.length) setErrors([]) }}>
    <ErrorSummary title={failure ? 'That did not work' : 'Check these details'} errors={failure ? [{ message: failure.message }] : errors} focusKey={attempt} />
    {children(id => errors.find(error => error.fieldId === id)?.message)}
    <div className="admin-savebar"><Button type="submit" variant="pill-solid" disabled={pending || done}>{pending || done ? busy : label}</Button></div>
  </form>
}
export function SignIn({ access, auth, basePath }: { access: AccessSnapshot; auth: StaffAuth; basePath: string }) {
  const [email, setEmail] = useState(''), [password, setPassword] = useState('')
  const notice = access.status === 'signed-out' ? access.message : undefined
  return <Frame access={access} basePath={basePath} onSignOut={auth.signOut} title="Sign in" introduction="Branch officers only. Event participants do not need an account." aside="Accounts are created by invitation. Ask a branch Admin if you need access.">
    {notice && <GuardNote>{notice}</GuardNote>}
    <AuthForm label="Sign in" busy="Signing in…" run={() => auth.signIn(email, password)} validate={() => [...(emailError(email) ? [{ fieldId: 'sign-in-email', message: emailError(email)! }] : []), ...(password ? [] : [{ fieldId: 'sign-in-password', message: 'Enter your password.' }])]}>{error => <>
      <FormField id="sign-in-email" label="Email address" required error={error('sign-in-email')}>{props => <input {...props} type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} />}</FormField>
      <FormField id="sign-in-password" label="Password" required error={error('sign-in-password')}>{props => <input {...props} type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />}</FormField>
    </>}</AuthForm>
  </Frame>
}
function CodeForm({ auth, factorId, label }: { auth: StaffAuth; factorId: string; label: string }) {
  const [code, setCode] = useState('')
  return <AuthForm label={label} busy="Checking…" run={() => auth.verify(factorId, code.replace(/\s/g, ''))} validate={() => codeError(code) ? [{ fieldId: 'mfa-code', message: codeError(code)! }] : []}>{error =>
    <FormField id="mfa-code" label="6-digit code" required error={error('mfa-code')}>{props => <input {...props} inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code} onChange={e => setCode(e.target.value)} />}</FormField>}</AuthForm>
}
export function MfaStep({ access, auth, basePath, onSignOut, onSkip }: { access: AccessSnapshot; auth: StaffAuth; basePath: string; onSignOut?: () => Promise<void>; onSkip: () => void }) {
  const [factor, setFactor] = useState<string | null | undefined>(undefined), [failed, setFailed] = useState(false), [attempt, setAttempt] = useState(0), [setup, setSetup] = useState<MfaEnrolment | null>(null), enrolling = useSubmit()
  useEffect(() => { let current = true; auth.verifiedFactor().then(id => { if (current) setFactor(id) }, () => { if (current) setFailed(true) }); return () => { current = false } }, [auth, attempt])
  const start = () => enrolling.submit(async () => { setSetup(await auth.enrol()) })
  return <Frame access={access} basePath={basePath} onSignOut={onSignOut} title="Verify your identity" introduction="Officer accounts, settings, participant records and publishing need a second step after your password." aside="Use any authenticator app that supports time-based codes.">
    {failed ? <div className="admin-form"><ErrorSummary title="Verification status could not be checked" errors={[{ message: 'The sign-in service could not be reached.' }]} focusKey={attempt} /><div className="admin-savebar"><Button onClick={() => { setFailed(false); setAttempt(value => value + 1) }}>Try again</Button></div></div>
      : factor === undefined ? <LoadingState label="Checking verification status" />
      : factor ? <><h2>Enter your code</h2><p>Open your authenticator app and enter the current code for this account.</p><CodeForm auth={auth} factorId={factor} label="Verify" /></>
      : setup ? <><h2>Scan, then confirm</h2><p>Scan this code with your authenticator app, or type the setup key into it. Then enter the 6-digit code the app shows.</p><img className="admin-auth__qr" src={setup.qrImage} alt="QR code for your authenticator app. The setup key below is the text alternative." width={200} height={200} /><p className="admin-help">Setup key: <code className="admin-auth__key">{setup.setupKey}</code></p><GuardNote>This key is shown once. Do not share it or save a screenshot of it.</GuardNote><CodeForm auth={auth} factorId={setup.factorId} label="Confirm and finish" /></>
      : <div className="admin-form"><h2>Set up an authenticator app</h2><p>You will scan a code once. After that, each sign-in asks for a 6-digit code from the app.</p><ErrorSummary title="Setup could not start" errors={enrolling.failure ? [{ message: enrolling.failure.message }] : []} focusKey={attempt} /><div className="admin-savebar"><Button variant="pill-solid" disabled={enrolling.pending} onClick={start}>{enrolling.pending ? 'Starting…' : 'Start setup'}</Button></div></div>}
    <p><button type="button" className="admin-link" onClick={onSkip}>Continue with limited access <span aria-hidden="true">›</span></button></p>
  </Frame>
}
export function AcceptInvitation({ access, auth, basePath, onSignOut, onDone }: { access: AccessSnapshot; auth: StaffAuth; basePath: string; onSignOut?: () => Promise<void>; onDone: () => void }) {
  const [token] = useState(() => invitationToken(window.location.hash)), [name, setName] = useState(''), [password, setPassword] = useState(''), [repeat, setRepeat] = useState('')
  // Take the token out of the address bar and history. It stays in memory for this page only.
  useEffect(() => { if (window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname) }, [])
  const frame = { access, basePath, onSignOut, title: 'Accept your invitation', introduction: 'Create your officer account for branch administration.', aside: 'The link works once and only for the address it was sent to.' }
  if (!token) return <Frame {...frame}><h2>Open the link from your email</h2><p>This page needs the full invitation link. Open it again from the email, or ask a branch Admin for a new invitation.</p><p><Link to={basePath}>Go to sign in</Link></p></Frame>
  return <Frame {...frame}>
    {access.status === 'active' && <GuardNote>You are signed in as {access.displayName}. Accepting this invitation signs this browser in to the invited account instead.</GuardNote>}
    <AuthForm label="Create account" busy="Creating account…" run={() => auth.acceptInvitation({ token, name, password })} onDone={onDone} validate={() => [
      ...(name.trim().length >= 2 && name.trim().length <= 160 ? [] : [{ fieldId: 'accept-name', message: 'Enter your full name.' }]), ...(passwordError(password) ? [{ fieldId: 'accept-password', message: passwordError(password)! }] : []), ...(password === repeat ? [] : [{ fieldId: 'accept-repeat', message: 'The two passwords do not match.' }])]}>{error => <>
      <FormField id="accept-name" label="Full name" required error={error('accept-name')}>{props => <input {...props} autoComplete="name" value={name} onChange={e => setName(e.target.value)} />}</FormField>
      <FormField id="accept-password" label="New password" required help="12 to 72 characters." error={error('accept-password')}>{props => <input {...props} type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} />}</FormField>
      <FormField id="accept-repeat" label="Repeat new password" required error={error('accept-repeat')}>{props => <input {...props} type="password" autoComplete="new-password" value={repeat} onChange={e => setRepeat(e.target.value)} />}</FormField>
    </>}</AuthForm>
  </Frame>
}
