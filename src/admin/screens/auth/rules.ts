export const PASSWORD_MIN = 12
/** Same bounds as the invitation function; bcrypt ignores anything past 72 bytes. */
export function passwordError(value: string) { return value.length >= PASSWORD_MIN && new TextEncoder().encode(value).length <= 72 ? null : 'Use 12 to 72 characters.' }
export function codeError(value: string) { return /^\d{6}$/.test(value.replace(/\s/g, '')) ? null : 'Enter the 6-digit code from your authenticator app.' }
export function invitationToken(hash: string) { return /^#token=([a-f0-9]{64})$/.exec(hash)?.[1] ?? null }
