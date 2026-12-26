/** Temporary owner-authorized Flickr selections. Replace this module and its
 * consumers when the database Media Library is ready. No API or DB records.
 * Rights: owner authorization in docs/IEEE_RWANDA_PHOTOGRAPHY_INVENTORY.md.
 * These are browser-retrieved medium renditions, never upscaled derivatives.
 */
import urStage from '../assets/temporary-photography/ur-cst-presentation-500.webp'
import urStageSmall from '../assets/temporary-photography/ur-cst-presentation-320.webp'
import urBanner from '../assets/temporary-photography/ur-cst-banner-375.webp'
import urBannerSmall from '../assets/temporary-photography/ur-cst-banner-320.webp'
import research from '../assets/temporary-photography/research-workshop-500.webp'
import researchSmall from '../assets/temporary-photography/research-workshop-320.webp'
import leadership from '../assets/temporary-photography/cmu-leadership-500.webp'
import leadershipSmall from '../assets/temporary-photography/cmu-leadership-320.webp'

function selection(src: string, small: string, width: number, height: number,
  photoId: string, albumId: string, alt: string, caption: string) {
  return { src, width, height, srcSet: `${small} 320w, ${src} ${width}w`,
    sizes: `(max-width: 640px) calc(100vw - 48px), ${width}px`,
    source: `https://www.flickr.com/photos/ieeerwanda/${photoId}/`,
    album: `https://www.flickr.com/photos/ieeerwanda/albums/${albumId}`,
    credit: 'IEEE Rwanda', alt, caption }
}
export const temporaryPhotography = {
  urPresentation: selection(urStage, urStageSmall, 500, 375,
    '55239043314', '72177720333391508',
    'A presenter standing on a curved lecture-room stage beside IEEE banners.',
    'Tartan Synergy — UR-CST: a campus presentation, from the IEEE Rwanda archive.'),
  urBanner: selection(urBanner, urBannerSmall, 375, 500,
    '55237896122', '72177720333391508',
    'An IEEE Students roll-up banner bearing the University of Rwanda IEEE Student Branch name in a campus corridor.',
    'Historical University of Rwanda Student Branch banner from the Tartan Synergy — UR-CST album.'),
  researchWorkshop: selection(research, researchSmall, 500, 281,
    '55657086967', '72177720336933297',
    'IEEE society and research-paper workshop banners beside a Carnegie Mellon University Africa lectern.',
    'IEEE Rwanda research-paper workshop setting at CMU Africa.'),
  cmuLeadership: selection(leadership, leadershipSmall, 500, 311,
    '55633639266', '72177720336763248',
    'A group posed in two rows in front of a Carnegie Mellon University wall emblem and event banners.',
    'Group photograph from the IEEE Rwanda leadership conference album at CMU Africa.'),
} as const
export type TemporaryPhotoKey = keyof typeof temporaryPhotography

// Placement decisions live with the temporary sources, rather than in page URLs.
export const temporaryPhotoPlacements = {
  homeGallery: 'urPresentation',
  about: 'urBanner',
  campusActivity: 'urPresentation',
  galleryCampus: 'urPresentation',
  communities: 'cmuLeadership',
  research: 'researchWorkshop',
} as const satisfies Record<string, TemporaryPhotoKey>
