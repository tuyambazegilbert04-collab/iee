import { TemporaryPhotograph } from '../TemporaryPhotograph'
import { temporaryPhotoPlacements } from '../temporaryPhotography'
import { CategoryLabel, EmptyState, ImageFrame, TextLink } from '../../components/ui'
import { archiveActivities, galleryPhotos } from './activityData'
import { FilterCollection } from './FilterCollection'
import { EditorialSection, InstitutionalCta } from './PageComponents'

export function ActivityArchivePage({news=false}:{news?:boolean}) {
  return <div className="interior-page" data-page-group="b">
    {/* A build with published records lists its events above this archive. */}
    {!news&&import.meta.env.VITE_PUBLIC_CONTENT_ENABLED !== 'true'&&<EditorialSection title="Upcoming events" id="upcoming-events"><EmptyState title="No upcoming events are currently listed" description="Explore the documented activity archive below. New dates and registration details will be listed once confirmed." /></EditorialSection>}
    <EditorialSection title={news?'Activity photo reports':'Documented activity archive'} id="activity-archive" intro="A curated record from the branch’s existing photographs. Exact activity dates are not published where they have not been confirmed. These are documented activities, not open registrations.">
      <FilterCollection items={archiveActivities}>{items=><div className="ds-grid-3">{items.map(item=><article key={item.id} id={item.id} className="interior-archive-card">
        {item.id === 'campus-forums' ? <TemporaryPhotograph photoKey={temporaryPhotoPlacements.campusActivity} ratio="16/10" /> : <ImageFrame {...item.image} ratio="16/10" flush />}
        <div className="interior-archive-card__copy"><div><CategoryLabel tone="blue">{item.category} · Documented activity</CategoryLabel></div><h3>{item.title}{news?' photo report':''}</h3><p>{item.summary}</p>
          {news?<><p>{item.report}</p><TextLink href="/gallery">Browse the gallery</TextLink></>:<TextLink href={`/news#${item.id}`}>View photo report</TextLink>}
        </div>
      </article>)}</div>}</FilterCollection>
    </EditorialSection>
    <InstitutionalCta title={news?'Explore the people and places behind the archive':'Find your next technical interest'} />
  </div>
}

export function GalleryPage() {
  return <div className="interior-page" data-page-group="b">
    <EditorialSection title="An authentic branch photo archive" id="photo-archive" intro="Twelve original photographs documenting regional symposiums, industrial visits, campus sessions and university context. Use each photograph or its source link to explore the original in a new tab.">
      <FilterCollection items={galleryPhotos}>{items=><div className="ds-grid-3">{items.map(item=>
        item.temporaryPhotoKey ? <div key={item.id} className="interior-gallery-figure">
          <TemporaryPhotograph photoKey={item.temporaryPhotoKey} ratio="16/10" />
        </div> : <figure key={item.id} className="interior-gallery-figure">
          <a className="interior-photo-link" href={item.image.src} target="_blank" rel="noopener noreferrer" aria-label={`${item.summary} Open full image in a new tab`}><img src={item.image.src} width={item.image.width} height={item.image.height} alt={item.image.alt} loading="lazy" decoding="async" /></a>
          <figcaption className="interior-photo-caption"><CategoryLabel tone="blue">{item.category}</CategoryLabel><p>{item.summary}</p></figcaption>
        </figure>)}</div>}</FilterCollection>
    </EditorialSection>
    <InstitutionalCta title="Read the stories behind the photographs" description="Explore the documented activity archive and photo reports for context." />
  </div>
}
