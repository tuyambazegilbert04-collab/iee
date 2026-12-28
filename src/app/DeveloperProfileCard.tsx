import type { HTMLAttributes } from 'react'
import type { HeadingLevel } from '../types/design-system'
import { CategoryLabel } from '../components/ui'
import { cx } from '../components/ui/cx'
import { developer, type DeveloperAttribution } from './developer'

export interface DeveloperProfileCardProps
  extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  readonly profile?: DeveloperAttribution
  readonly headingLevel?: HeadingLevel
}

export function DeveloperProfileCard({
  profile = developer,
  headingLevel: HeadingTag = 'h3',
  className,
  ...rest
}: DeveloperProfileCardProps) {
  return (
    <article
      data-surface="white"
      className={cx('developer-card', className)}
      {...rest}
    >
      <a
        href={profile.portfolioUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="developer-card__link"
      >
        <div className="developer-card__media">
          {profile.portrait ? (
            <img
              src={profile.portrait.src}
              alt={profile.portrait.alt}
              width={profile.portrait.width}
              height={profile.portrait.height}
              loading="lazy"
              decoding="async"
              className="developer-card__portrait"
            />
          ) : (
            <div className="developer-card__monogram" aria-hidden="true">
              <span>{profile.initials}</span>
            </div>
          )}
        </div>

        <div className="developer-card__body">
          <div className="developer-card__identity">
            <div>
              <CategoryLabel tone="blue">{profile.role}</CategoryLabel>
            </div>
            <HeadingTag className="developer-card__name">
              {profile.name}
            </HeadingTag>
          </div>
          <p className="developer-card__bio">{profile.biography}</p>
          <p className="developer-card__contribution">{profile.contribution}</p>

          <div className="developer-card__action">
            <span className="ds-btn ds-btn--pill-outline developer-card__cta">
              <span>Explore Portfolio</span>
              <span className="sr-only"> (opens in a new tab)</span>
              <span aria-hidden="true">&#8599;</span>
            </span>
          </div>
        </div>
      </a>
    </article>
  )
}
