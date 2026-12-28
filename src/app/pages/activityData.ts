import { temporaryPhotography, temporaryPhotoPlacements } from '../temporaryPhotography'
import { activities } from '../content'
import { happeningSection } from '../homepageData'

export const archiveActivities=activities.map((activity,index)=>({
  ...activity,
  category:['Symposium','Industrial visit','Campus forums'][index],
  image:happeningSection.items[index].image,
  report:[
    'The archive records participants and speakers beneath the IEEE Computer Society SYP TechX Rwanda banner. Session and group photographs document the gathering and its career-growth theme.',
    'The archive shows students at Zipline Muhanga Flight Operations and inside an engineering maintenance bay. The photographs document field exposure to flight operations and engineering facilities.',
    'The archive records campus presentations and student discussions alongside University of Rwanda IEEE Student Branch, IEEE society and partner student-branch banners.',
  ][index],
}))
const photoUrls=import.meta.glob('../../GALLERY/*.jpg',{eager:true,import:'default',query:'?url'}) as Record<string,string>
const photoMetadata=[
  ['TECHX1.jpg','TechX Rwanda',800,500,'Participants and speakers beneath the IEEE Computer Society SYP TechX Rwanda banner.'],
  ['TECHX2.jpg','TechX Rwanda',800,640,'Group photograph displaying student branch and regional IEEE organization banners.'],
  ['TECHX3.jpg','TechX Rwanda',800,640,'Participants gathered for a group photograph at TechX Rwanda.'],
  ['TECHX4.jpg','TechX Rwanda',800,640,'Speaker at a microphone with an IEEE desk flag.'],
  ['INDUSTRIAL VISIT1.jpg','Industrial visit',2048,1366,'Branch participants at Zipline Muhanga Flight Operations.'],
  ['INDUSTRIALVISIT2.jpg','Industrial visit',800,607,'Students in IEEE shirts discussing operations during the Zipline visit.'],
  ['INDUSTRIALVISIT3.jpg','Industrial visit',800,534,'Participants inside an engineering maintenance bay at Zipline Muhanga.'],
  ['START1.jpg','Campus & joint forums',799,534,'Student speaker beside an IEEE Communications Society Rwanda banner.'],
  ['START 2.jpg','Campus & joint forums',800,600,'Student presentation in a seminar room with IEEE technical society banners.'],
  ['START3.jpg','Campus & joint forums',1536,2048,'University of Rwanda College of Science and Technology campus monument sign.'],
  ['START4.jpg','Campus & joint forums',800,600,'Campus presenter beside a University of Rwanda IEEE Student Branch banner.'],
  ['START5.jpg','Campus & joint forums',800,450,'Campus seminar participants beside the University of Rwanda IEEE Student Branch banner.'],
] as const
export const galleryPhotos=photoMetadata.map(([file,category,width,height,summary],index)=>{
  const temporaryPhotoKey = file === 'START4.jpg' ? temporaryPhotoPlacements.galleryCampus : undefined
  const photo = temporaryPhotoKey ? temporaryPhotography[temporaryPhotoKey] : undefined
  return {id:`photo-${index+1}`,title:photo ? 'Tartan Synergy — UR-CST presentation' : file,
    summary:photo?.caption ?? summary, category, temporaryPhotoKey,
    image:photo ?? {src:photoUrls[`../../GALLERY/${file}`],width,height,alt:summary}}
})
