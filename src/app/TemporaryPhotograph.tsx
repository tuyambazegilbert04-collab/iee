import { useState } from 'react'
import { temporaryPhotography, type TemporaryPhotoKey } from './temporaryPhotography'
import './temporaryPhotography.css'

export function TemporaryPhotograph({ photoKey, ratio = 'natural' }: {
  photoKey: TemporaryPhotoKey; ratio?: 'natural' | '16/10'
}) {
  const photo = temporaryPhotography[photoKey]
  const [failedSource, setFailedSource] = useState<string | null>(null)
  const failed = failedSource === photo.src
  return <figure className="temporary-photograph" data-temporary-photo={photoKey}
    style={{ maxInlineSize: photo.width }}>
    {failed ? <div className="temporary-photograph__fallback" role="img"
      aria-label="Photograph unavailable" style={{ aspectRatio: ratio === '16/10' ? '16 / 10' : `${photo.width} / ${photo.height}` }}>
      Photograph unavailable
    </div> : <img src={photo.src} srcSet={photo.srcSet} sizes={photo.sizes}
      width={photo.width} height={photo.height} alt={photo.alt}
      loading="lazy" decoding="async"
      style={ratio === '16/10' ? { aspectRatio: '16 / 10', objectFit: 'cover', objectPosition: 'center' } : undefined}
      onError={() => setFailedSource(photo.src)} />}
    <figcaption className="temporary-photograph__caption">
      <p>{photo.caption}</p>
      <p>{failed ? 'Source of unavailable photograph: ' : 'Photo: '}
        <a href={photo.source} target="_blank" rel="noopener noreferrer">{photo.credit} / Flickr<span className="sr-only"> (opens in a new tab)</span></a>
        {' · '}<a href={photo.album} target="_blank" rel="noopener noreferrer">Original album<span className="sr-only"> (opens in a new tab)</span></a>
      </p>
    </figcaption>
  </figure>
}
