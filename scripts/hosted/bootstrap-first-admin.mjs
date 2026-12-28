// First administrator setup. Run by that person, in their own terminal:  node scripts/hosted/bootstrap-first-admin.mjs
// The password is typed here, never shown, stored or passed on a command line. ADMIN is granted only after Supabase confirms the mailbox.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'
import { createClient } from '@supabase/supabase-js'
const REF = 'tghxmaaelmhurkzxozgp', lit = value => `'${value.replaceAll("'", "''")}'`
export async function bootstrap({ service, sql, ask, say, sendConfirmation, wait = 600_000, every = 5_000 }) {
  if (Number(sql("SELECT count(*) AS n FROM public.user_role_assignments WHERE role='ADMIN'")[0].n)) throw new Error('An Admin already exists. Use an invitation instead.')
  const name = (await ask('Full name: ')).trim(), email = (await ask('Email address: ')).trim().toLowerCase()
  if (name.length < 2 || name.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a full name and a valid email address.')
  const password = await ask('New password (12 to 72 characters, not shown): ', true)
  if (password.length < 12 || Buffer.byteLength(password) > 72) throw new Error('Use 12 to 72 characters.')
  if (await ask('Repeat password: ', true) !== password) throw new Error('The two passwords do not match.')
  const found = sql(`SELECT id::text AS id FROM auth.users WHERE lower(email)=${lit(email)}`)[0]
  const account = found ? await service.auth.admin.updateUserById(found.id, { password }) : await service.auth.admin.createUser({ email, password, email_confirm: false })
  if (account.error) throw new Error(`The account could not be prepared: ${account.error.message}`)
  const { id } = account.data.user, confirmed = async () => Boolean((await service.auth.admin.getUserById(id)).data.user?.email_confirmed_at)
  if (!await confirmed()) {
    const sent = await sendConfirmation(email)
    if (sent.error) throw new Error(`Supabase did not send the confirmation email (${sent.error.code ?? 'error'}: ${sent.error.message}). No access was granted. Run this again when email is available.`)
    say(`Open the confirmation email sent to ${email} and select its link. Keep this window open.`)
    for (const end = Date.now() + wait; !await confirmed();) { if (Date.now() > end) throw new Error('The address was not confirmed in time. No access was granted. Run this again.'); await new Promise(done => setTimeout(done, every)) }
  }
  sql(`SELECT public.bootstrap_initial_admin(${lit(id)},${lit(name)})::text AS id`)
  say('Address confirmed. The first Admin account is active; protected areas stay closed until you set up an authenticator app at sign-in.')
  const template = readFileSync(new URL('../../supabase/migrations/20261226001600_staff_operations.sql', import.meta.url), 'utf8').match(/E'(\{\{branch_name\}\}[^']+)'/)[1].replaceAll('\\n', '\n')
  say(`\nInvitation email wording:\n\n${template}`)
  if ((await ask('Type APPROVE to approve this wording under your name, or press Enter to decide later: ')).trim() === 'APPROVE') { sql(`SELECT public.install_staff_invitation_template(${lit(id)})::text AS id`); say('Invitation wording approved.') } else say('Not approved. Invitations stay unavailable until it is.')
  return id
}
function terminalAsk(question, hidden = false) {
  return new Promise(done => { const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true }); rl.question(question, answer => { rl.close(); if (hidden) process.stdout.write('\n'); done(answer) }); if (hidden) rl._writeToOutput = () => {} })
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (!process.stdin.isTTY) throw new Error('Run this in an interactive terminal.')
    const env = Object.fromEntries(readFileSync('.env', 'utf8').split('\n').map(l => l.match(/^(\w+)=(.*)$/)).filter(Boolean).map(m => [m[1], m[2].trim().replace(/^["']|["']$/g, '')])), url = env.VITE_SUPABASE_URL
    if (new URL(url).hostname !== `${REF}.supabase.co`) throw new Error('Unexpected Supabase project.')
    const options = { auth: { persistSession: false, autoRefreshToken: false } }, visitor = createClient(url, env.VITE_SUPABASE_ANON_KEY, options)
    const sql = query => { const r = spawnSync('npx', ['--yes', 'supabase@3.5.0', 'db', 'query', `--remote=${REF}`, '--yes', '--output-format', 'json', query], { encoding: 'utf8', timeout: 120_000 }); let reply; try { reply = JSON.parse(r.stdout) } catch { /* reported below */ } const rows = Array.isArray(reply) ? reply : reply?.rows /* the CLI wraps rows only for AI agents */; if (r.status !== 0 || !rows) throw new Error(`Database step failed: ${reply?.error?.message ?? (r.stderr?.trim().split('\n').at(-1) || 'no reply')}`); return rows }
    console.log(`First Admin setup for project ${REF} (Supabase label: PRODUCTION).\nChecking the project. Do not type until you see "Full name".`)
    await bootstrap({ service: createClient(url, env.SUPABASE_SERVICE_ROLE_SECRET, options), sql, ask: terminalAsk, say: console.log, sendConfirmation: email => visitor.auth.resend({ type: 'signup', email }) })
  } catch (error) { console.error(error.message); process.exitCode = 1 }
}
