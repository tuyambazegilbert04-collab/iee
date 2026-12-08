import gilbertPortrait from '../assets/developer/gilbert-tuyambaze-light.jpeg'

export interface DeveloperAttribution {
  readonly name: string
  readonly role: string
  readonly initials: string
  readonly interests: readonly string[]
  readonly biography: string
  readonly contribution: string
  readonly portfolioUrl: string
  readonly portrait?: {
    readonly src: string
    readonly alt: string
    readonly width: number
    readonly height: number
  }
}

export const developer: DeveloperAttribution = {
  name: 'Gilbert Tuyambaze',
  role: 'Lead Developer & Web Architect',
  initials: 'GT',
  interests: [
    'Applied Physics',
    'Software Development',
    'Engineering',
    'Technological Innovation',
  ],
  biography:
    'Gilbert Tuyambaze is an Applied Physics student and software developer passionate about building meaningful digital solutions at the intersection of science, engineering and technology.',
  contribution:
    'He led the redesign, software architecture and technical delivery of the IEEE Univ-Rwanda Student Branch digital platform.',
  portfolioUrl: 'https://tuyambaze-gilbert.vercel.app/',
  portrait: {
    src: gilbertPortrait,
    alt: 'Gilbert Tuyambaze, Lead Developer & Web Architect',
    width: 719,
    height: 1080,
  },
}
