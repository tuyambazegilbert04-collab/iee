/** Enrolment material for an authenticator app. Held in component state only, never stored or logged. */
export interface MfaEnrolment { factorId: string; qrImage: string; setupKey: string }
/** Staff authentication as the screens see it. The caller supplies the implementation; roles still come only from the database. */
export interface StaffAuth {
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>
  /** The verified factor to challenge, or null when this account has not set one up. */
  verifiedFactor(): Promise<string | null>
  enrol(): Promise<MfaEnrolment>
  verify(factorId: string, code: string): Promise<void>
  /** Creates the invited account, then signs in with the password just chosen. */
  acceptInvitation(input: { token: string; name: string; password: string }): Promise<void>
}
