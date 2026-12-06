/**
 * IEEE UR-CST Student Branch — Shared Content, Publication & Brand Governance Contracts
 * Enforces docs/CONTENT_GOVERNANCE.md and docs/WEBSITE_ARCHITECTURE.md across Phases 1-5.
 */

export const WORKING_BRANCH_IDENTITY = {
  fullName:
    'IEEE University of Rwanda — College of Science and Technology Student Branch',
  shortName: 'IEEE UR-CST Student Branch',
  universityLine: 'University of Rwanda — College of Science and Technology',
  canonicalJoinUrl: 'https://www.ieee.org/membership/join',
  canonicalBenefitsUrl: 'https://www.ieee.org/membership/membership-benefits',
} as const

/** Publication lifecycle states enforced before dynamic database content is rendered (IR-05). */
export type PublicationStatus = 'draft' | 'published' | 'archived'

/**
 * Explicit 4-way runtime data state (IR-05):
 * - 'unconfigured': Supabase env vars absent; safe to render dated static repository archive.
 * - 'loading': Network request in flight.
 * - 'empty': Configured live query succeeded with 0 published rows (render EmptyState, NEVER stale fixtures).
 * - 'populated': Configured live query succeeded with >= 1 published row.
 * - 'error': Network or query failure (render ErrorState with retry / fallback).
 */
export type AsyncResourceStatus =
  | 'unconfigured'
  | 'loading'
  | 'empty'
  | 'populated'
  | 'error'

/** 4-tier technical community classification preventing unverified local charter claims (Section 7). */
export type CommunityAffiliationTier =
  | 'confirmed-sb-chapter'
  | 'confirmed-affinity-group'
  | 'global-ieee-society'
  | 'regional-collaboration'

export type EventScope = 'UR-CST SB' | 'IEEE Global' | 'IEEE Region 8'

export type PortraitVerificationStatus =
  | 'verified-with-consent'
  | 'pending-verification'
