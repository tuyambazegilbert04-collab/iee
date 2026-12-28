import type { HTMLAttributes } from 'react'
import type { CardImageSpec, VerifiedPortraitSpec, HeadingLevel } from '../../types/design-system'
import { CategoryLabel } from './CategoryLabel'
import { getResponsiveImageAttrs } from './imageAttrs'
import { cx } from './cx'

export interface ProfilePlaceholderProps extends HTMLAttributes<HTMLElement> {
  readonly role: string
  readonly name?: string
  readonly affiliation?: string
  readonly statusNote?: string
  readonly verifiedPortrait?: VerifiedPortraitSpec
  readonly historicalPortrait?: CardImageSpec & { readonly authorization: 'owner-authorized-historical' }
  readonly placeholderLabel?: string
  readonly headingLevel?: HeadingLevel
}

export function ProfilePlaceholder({
  role,
  name = 'Officer Name Pending Verification',
  affiliation = 'IEEE Univ-Rwanda Executive Committee',
  statusNote,
  verifiedPortrait,
  historicalPortrait,
  placeholderLabel = 'Official Portrait Pending',
  headingLevel: HeadingTag = 'h3',
  className,
  ...rest
}: ProfilePlaceholderProps) {
  const portrait = verifiedPortrait?.verification === 'verified-with-consent'
    ? verifiedPortrait
    : historicalPortrait?.authorization === 'owner-authorized-historical'
      ? historicalPortrait
      : undefined

  return (
    <article data-surface="white" className={cx('ds-profile-card', className)} {...rest}>
      <div className="ds-profile-card__media">
        {portrait ? (
          <img {...getResponsiveImageAttrs(portrait)} />
        ) : (
          <div
            role="img"
            aria-label={`Neutral profile placeholder for ${role}`}
            className="ds-profile-placeholder"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
              className="ds-profile-placeholder__icon"
            >
              <circle cx="12" cy="8" r="4" />
              <path d="M4 20c1.8-3.6 5-5.5 8-5.5s6.2 1.9 8 5.5" />
            </svg>
            <span className="ds-profile-placeholder__badge">
              {placeholderLabel}
            </span>
          </div>
        )}
      </div>
      <div className="ds-profile-card__body">
        <div>
          <CategoryLabel tone="blue">{role}</CategoryLabel>
        </div>
        <HeadingTag className="ds-profile-card__name">{name}</HeadingTag>
        {affiliation && <p className="ds-profile-card__meta">{affiliation}</p>}
        {statusNote && <p className="ds-profile-card__meta">{statusNote}</p>}
      </div>
    </article>
  )
}
