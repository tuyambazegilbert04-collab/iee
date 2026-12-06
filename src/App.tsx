import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowUpRight, CalendarDays, Check, ChevronRight, Globe2, Mail, MapPin, Menu, Send, Sparkles, Users, X } from 'lucide-react'
import { supabase } from './lib/supabase'
import logoImage from './GALLERY/logo.PNG?url'
import techX1Image from './GALLERY/TECHX1.jpg'
import techX2Image from './GALLERY/TECHX2.jpg'
import techX3Image from './GALLERY/TECHX3.jpg'
import techX4Image from './GALLERY/TECHX4.jpg'
import startImage from './GALLERY/START 2.jpg'
import industrialVisitImage from './GALLERY/INDUSTRIALVISIT2.jpg'
import industrialVisitImageTwo from './GALLERY/INDUSTRIALVISIT3.jpg'
import chairmanPhoto from './team profile/chairman.png'
import viceChairmanPhoto from './team profile/vice chairman.png'
import secretaryPhoto from './team profile/secretary.jpeg'
import webmasterPhoto from './team profile/webmaster.jpeg'
import mediaLeadPhoto from './team profile/media lead.jpeg'
import treasurerPhoto from './team profile/treasurer (2).jpeg'
import './App.css'

const heroSlides = [
  { image: techX1Image },
  { image: techX2Image },
  { image: techX3Image },
  { image: techX4Image },
]

const events = [
  { scope: 'URSB', status: 'Registration open', date: '12', month: 'APR', year: '2026', type: 'Workshop', title: 'Build your first IoT prototype', description: 'A practical afternoon turning a simple idea into a working sensor project.', venue: 'University of Rwanda · Huye campus', time: '10:00 AM – 2:00 PM', action: 'Reserve a place', featured: true },
  { scope: 'URSB', status: 'Planned', date: '25', month: 'APR', year: '2026', type: 'Branch talk', title: 'Careers that cross borders', description: 'Meet engineers building meaningful technology from Rwanda to the world.', venue: 'Kigali · Venue to be confirmed', time: '2:00 PM – 4:00 PM', action: 'View details', featured: false },
  { scope: 'IEEE', status: 'Save the date', date: '07', month: 'MAY', year: '2026', type: 'Global event', title: 'IEEE student leadership forum', description: 'Connect with students and leaders from across the global IEEE community.', venue: 'Online · IEEE event', time: '4:00 PM – 6:00 PM CAT', action: 'Track event', featured: false },
]

const teamMembers = [
  { role: 'Chairman', image: chairmanPhoto },
  { role: 'Vice Chairman', image: viceChairmanPhoto },
  { role: 'Secretary', image: secretaryPhoto },
  { role: 'Webmaster', image: webmasterPhoto },
  { role: 'Media Lead', image: mediaLeadPhoto },
  { role: 'Treasurer', image: treasurerPhoto },
]

const JOIN_LINK = "https://www.ieee.org/profile/public/createwebaccount/showCreateAccount.html?url=https%3A%2F%2Fwww.ieee.org%2Fmembership%2Fjoin&ShowMGAMarkeatbilityOptIn=true";

function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [activeSlide, setActiveSlide] = useState(0)
  const [route, setRoute] = useState(window.location.hash.slice(1) || 'home')

  useEffect(() => {
    const handleRouteChange = () => setRoute(window.location.hash.slice(1) || 'home')
    window.addEventListener('hashchange', handleRouteChange)
    return () => window.removeEventListener('hashchange', handleRouteChange)
  }, [])

  const goTo = (target: string) => {
    window.location.hash = target
    setMenuOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveSlide((slide) => (slide + 1) % heroSlides.length)
    }, 5500)

    return () => window.clearInterval(timer)
  }, [])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)

    if (!supabase) {
      setSubmitError('Message sending is not configured right now. Please email ieeeursb@ur.ac.rw instead.')
      return
    }

    setIsSubmitting(true)
    setSubmitError('')

    try {
      const { error } = await supabase.from('contact_messages').insert({
        name: formData.get('name'),
        email: formData.get('email'),
        message: formData.get('message'),
      })

      if (error) throw error
      setSubmitted(true)
    } catch {
      setSubmitError('Your message could not be sent. Please try again or email ieeeursb@ur.ac.rw.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="site-shell">
      <header className="site-header">
        <button className="brand brand-button" type="button" onClick={() => goTo('home')} aria-label="IEEE URSB home">
          <img className="brand-logo" src={logoImage} alt="IEEE URSB" />
        </button>
        <button className="menu-toggle" type="button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation">
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
        <nav className={menuOpen ? 'main-nav is-open' : 'main-nav'}>
          <button className={route === 'home' ? 'nav-link is-active' : 'nav-link'} type="button" onClick={() => goTo('home')}>Home</button>
          <button className={route === 'about' ? 'nav-link is-active' : 'nav-link'} type="button" onClick={() => goTo('about')}>About</button>
          <button className={route === 'team' ? 'nav-link is-active' : 'nav-link'} type="button" onClick={() => goTo('team')}>Team</button>
          <button className={route === 'events' ? 'nav-link is-active' : 'nav-link'} type="button" onClick={() => goTo('events')}>Events</button>
          <button className={route === 'updates' ? 'nav-link is-active' : 'nav-link'} type="button" onClick={() => goTo('updates')}>Updates</button>
          <a className="nav-cta" href={JOIN_LINK} target="_blank" rel="noopener noreferrer">Join <ArrowUpRight size={16} /></a>
        </nav>
      </header>
      <main className={`page-view page-${route}`}>
        <section className="team-section section" id="team"><div className="section-label">/ Meet the team</div><div className="team-heading"><h1>People who<br /><em>make it happen.</em></h1><p>Meet the student leaders building the IEEE community at the University of Rwanda.</p></div><div className="team-grid">{teamMembers.map((member, index) => <article className="team-member" key={member.role}><div className="team-photo-wrap"><img src={member.image} alt={`${member.role}, IEEE URSB`} /><span className="team-number">{String(index + 1).padStart(2, '0')}</span></div><div className="team-member-copy"><p>IEEE URSB · EXECUTIVE COMMITTEE</p><h2>{member.role}</h2></div></article>)}</div></section>
        <section className="hero" id="home"><div className="hero-content"><p className="eyebrow"><Sparkles size={15} /> IEEE student branch</p><h1>Build what the<br /><em>future needs.</em></h1><p className="hero-intro">A community of curious students at the University of Rwanda learning, leading, and creating impact through technology.</p></div><div className="hero-visual" role="region" aria-label="TECHX photo carousel"><div className="hero-slides">{heroSlides.map((slide, index) => <div className={index === activeSlide ? 'hero-slide is-active' : 'hero-slide'} key={index} style={{ backgroundImage: `url(${slide.image})` }} />)}</div><div className="photo-wash" /><div className="visual-grid" /><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="visual-caption"><span className="caption-line" /> Kigali · Rwanda <MapPin size={14} /></div></div></section>
        <section className="intro-section section" id="about"><div className="section-label">/ 01 · About the branch</div><div className="intro-grid"><h2>Engineering<br /><span>in action.</span></h2><div className="intro-copy"><p>The IEEE University of Rwanda Student Branch is the local chapter of IEEE at the University of Rwanda. We connect students to the knowledge, professional community, and hands-on practice that help turn engineering education into real-world impact.</p><a className="text-link" href={JOIN_LINK} target="_blank" rel="noopener noreferrer">Join the community <ChevronRight size={16} /></a></div></div><div className="about-story"><div><span className="about-kicker">Why the branch exists</span><p>Rwanda's development is increasingly technological, across energy, connectivity, infrastructure, industry, and digital systems. That progress depends on engineers who can move from theory to application, work across disciplines, and turn problems into working solutions.</p><p>The University of Rwanda gives students the theory. IEEE connects them with practising engineers, technical communities, publications, standards, and international networks. Our Branch brings these worlds together while students are still studying.</p></div><div className="about-status"><span className="about-kicker">Who we are and our status</span><p>We are part of a global technical and professional organisation, not an ordinary student club. Members can engage with IEEE Technical Societies, Affinity Groups, publications, standards, and conferences beyond the University, and take part in professional engineering practice before graduation.</p><p>The Branch operates under IEEE's Constitution and Bylaws and as a recognised student organisation of the University of Rwanda. We are accountable to both; we are not a separate legal entity.</p></div></div><div className="purpose-grid"><article className="purpose-statement"><span className="about-kicker">Our mission</span><p>To develop the next generation of engineers who will build the prosperity of Rwanda and contribute to advancing technology for humanity, by giving University of Rwanda students a direct connection to global engineering knowledge, professional communities, and hands-on engineering practice.</p></article><article className="purpose-statement purpose-vision"><span className="about-kicker">Our vision</span><p>To be Rwanda's leading student-driven engineering community, recognised within IEEE Region 8 and by Rwanda's engineering sector for producing graduates who move seamlessly from classroom learning to real-world innovation.</p></article></div><div className="objectives"><div className="objectives-heading"><span className="about-kicker">Our objectives</span><p>We make that mission practical through three commitments.</p></div><div className="pillars"><article><span className="pillar-number">01</span><Users size={24} /><h3>Join</h3><p>Become part of IEEE's global engineering community and connect with practising professionals.</p></article><article><span className="pillar-number">02</span><Sparkles size={24} /><h3>Put knowledge to work</h3><p>Turn classroom learning into hands-on projects, technical events, and practical skills.</p></article><article><span className="pillar-number">03</span><ArrowUpRight size={24} /><h3>Lead with impact</h3><p>Prepare students to build solutions that serve Rwanda and advance technology for humanity.</p></article></div></div></section>
        <section className="events-section section" id="events"><div className="section-heading"><div><div className="section-label">/ 02 · Event tracker</div><h2>What is coming<br /><span>next.</span></h2></div><a className="button button-outline" href="#contact">Suggest an event <ArrowUpRight size={16} /></a></div><div className="event-scope-key"><span><i className="scope-dot scope-local" /> University of Rwanda Student Branch</span><span><i className="scope-dot scope-global" /> IEEE beyond our branch</span></div><div className="event-list">{events.map((event) => <article className={event.featured ? 'event-card featured-event' : 'event-card'} key={event.title}><div className="event-card-top"><div className="event-date"><strong>{event.date}</strong><span>{event.month}<br />{event.year}</span></div><span className={event.scope === 'URSB' ? 'scope-badge scope-badge-local' : 'scope-badge scope-badge-global'}>{event.scope === 'URSB' ? 'URSB' : 'IEEE'} <Globe2 size={12} /></span></div><div className="event-type">{event.type} · {event.status}</div><h3>{event.title}</h3><p>{event.description}</p><div className="event-info"><span><MapPin size={13} /> {event.venue}</span><span><CalendarDays size={13} /> {event.time}</span></div><a className="event-link" href="#contact">{event.action} <ArrowUpRight size={16} /></a>{event.featured && <div className="event-art"><span>01</span></div>}</article>)}</div><div className="event-template"><div><span className="section-label">/ Planning template</span><h3>Keep the branch calendar moving.</h3><p>Use this format whenever you add an event: scope, status, date, type, venue, time, description, and registration link.</p></div><code>scope: URSB | IEEE<br />status: Planned<br />date: YYYY-MM-DD<br />registration_url: https://...</code></div></section>
        <section className="updates-section section" id="updates"><div className="section-heading"><div><div className="section-label">/ 03 · From the branch</div><h2>Small notes.<br /><span>Real momentum.</span></h2></div><a className="text-link" href="#contact">All updates <ChevronRight size={16} /></a></div><div className="update-grid"><article><div className="update-image image-blue" style={{ backgroundImage: `url(${startImage})` }}><span>IEEE<br />DAY</span><small>2025</small></div><div className="update-meta">Community · 06.09.25</div><h3>What we learned from our first IEEE Day together</h3><a href="#contact" aria-label="Read IEEE Day update"><ArrowUpRight size={19} /></a></article><article><div className="update-image image-yellow" style={{ backgroundImage: `url(${industrialVisitImage})` }}><span>MAKE<br />SPACE</span><small>LAB 01</small></div><div className="update-meta">Projects · 18.08.25</div><h3>Inside the student projects making waves on campus</h3><a href="#contact" aria-label="Read student projects update"><ArrowUpRight size={19} /></a></article><article><div className="update-image image-ink" style={{ backgroundImage: `url(${industrialVisitImageTwo})` }}><span>PEOPLE<br />POWER</span><small>MEET 04</small></div><div className="update-meta">People · 02.08.25</div><h3>Meet the students behind our next chapter</h3><a href="#contact" aria-label="Read people update"><ArrowUpRight size={19} /></a></article></div></section>
        <section className="contact-section section" id="contact"><div className="contact-intro"><div className="section-label">/ 04 · Say hello</div><h2>Have a question?<br /><span>Let's talk.</span></h2><p>Whether you want to join, collaborate, or bring an idea to campus, we would love to hear from you.</p><div className="contact-details"><a href="mailto:ieeeursb@ur.ac.rw"><Mail size={18} /> ieeeursb@ur.ac.rw</a><span><MapPin size={18} /> University of Rwanda · Kigali</span></div></div><div className="contact-form-wrap">{submitted ? <div className="success-message"><span><Check size={26} /></span><h3>Message received.</h3><p>Thank you for reaching out. The branch team will be in touch soon.</p><button className="button button-outline" type="button" onClick={() => setSubmitted(false)}>Send another message</button></div> : <form className="contact-form" onSubmit={handleSubmit}><label>Name<input required name="name" placeholder="Your name" /></label><label>Email<input required type="email" name="email" placeholder="you@example.com" /></label><label>What can we help with?<textarea required name="message" placeholder="Tell us a little about it..." rows={4} /></label>{submitError && <p className="contact-error" role="alert">{submitError}</p>}<button className="button button-primary" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Sending...' : 'Send message'} <Send size={16} /></button></form>}</div></section>
      </main>
      <footer className="site-footer">
        <div className="footer-brand">
          <img className="brand-logo" src={logoImage} alt="IEEE URSB" />
          <p>Advancing technology<br />for humanity.</p>
        </div>
        <div className="footer-links">
          <div><span>Explore</span><a href="#about">About us</a><a href="#events">Events</a><a href="#updates">Updates</a></div>
          <div><span>Join</span><a href="mailto:ieeeursb@ur.ac.rw">Email us</a><a href="#contact">Contact</a><a href={JOIN_LINK} target="_blank" rel="noopener noreferrer">IEEE Membership <ArrowUpRight size={14} /></a></div>
        </div>
        <div className="footer-bottom">
          <span>© 2025 IEEE URSB</span>
          <span>Built by students, for students <span className="footer-heart">✦</span></span>
        </div>
      </footer>
    </div>
  )
}

export default App
