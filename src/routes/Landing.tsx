import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpRight, Menu, Plus, X } from 'lucide-react'
import { clamp, ease, followScroll } from '../tour/progress'
import { createLoungeShot } from '../tour/loungeShot'
import '../tour/loungeShot.css'
import { startTour } from '../tour/startTour'
import { InteriorStory } from '../tour/InteriorStory'
import '@fontsource-variable/archivo/standard.css'
import '@fontsource-variable/inter'
import '@fontsource/instrument-serif/latin-400-italic.css'
import '../tour/tour.css'
import { DesignComparison, PlotSize, Questions } from './StudioSections'
import './studioSections.css'
import { FeatureDemo, useSampleDesign } from './FeatureDemo'

const navigation = ['Tour', 'Interiors', 'Studio', 'Designs', 'Process', 'Features', 'Plot']
const chapters = [
  { place: 'Floor plans', at: 0 / 100, caption: 'Two floor plans, one two-storey villa.' },
  { place: 'Ground floor', at: 10 / 100, caption: 'The first walls trace the rooms on the drawing.' },
  { place: 'Upper floor', at: 17 / 100, caption: 'A second floor takes shape above the living spaces.' },
  { place: 'Exterior', at: 23.5 / 100, caption: 'The garden path leads from the pool to the front door.' },
  { place: 'Entrance', at: 32 / 100, caption: 'The glass doors slide open. Step inside.' },
  { place: 'Guest bedroom', at: 37 / 100, caption: 'A ground-floor bedroom keeps guests close to the garden.' },
  { place: 'Living room', at: 42 / 100, caption: 'The seating leaves a clear path to the kitchen.' },
  { place: 'Kitchen', at: 45 / 100, caption: 'The island separates the cooking area from the living room.' },
  { place: 'Study', at: 52 / 100, caption: 'A desk by the window gives you a quiet place to work.' },
  { place: 'Spiral staircase', at: 66 / 100, caption: 'Follow the curve of the stairs to the upper floor.' },
  { place: 'Suite 01', at: 83.6 / 100, caption: 'The first suite pairs a spacious bedroom with a private bath.' },
  { place: 'Suite 02', at: 93 / 100, caption: 'Across the landing, a second bedroom looks out over the garden.' },
  { place: 'Balcony · Garden view', at: 100 / 100, caption: 'Look over the pool, then try your own bathroom finishes.' },
]
const process = [
  ['Set the brief', 'Enter your plot dimensions or upload an image of your plan. Choose the rooms, floors and outdoor spaces you need.', '/tour/model.webp', 'Scale model of a courtyard bungalow'],
  ['Compare plans', 'Look at four design options side by side. Check room sizes, circulation and site coverage on each floor.', '/sample-plans/sample-2d-villa-plan.png', 'Example ground floor plan with room dimensions'],
  ['Step inside', 'Switch from a plan to a furnished model. Lift off the roof, inspect each level or walk through at eye level.', '/tour/living.webp', 'Living room concept with views into a tropical garden'],
  ['Estimate costs', 'Choose finishes room by room. See how much material each room needs and what it could cost, then export your estimate.', '/tour/kitchen.webp', 'Kitchen concept with stone counters and walnut cabinets'],
]
const features = [
  ['Site feasibility', 'Check plot coverage, setbacks, building height and the space available for your brief. Enter your site dimensions or choose a plot size in guntha.'],
  ['2D floor plans', 'Explore alternative layouts, edit individual rooms and check the area schedule for each floor. You can also import and calibrate a drawing of an existing home.'],
  ['3D walkthroughs', 'Inspect walls, openings and furnishings in the 3D model. Switch to a cutaway or walk through your home to check how rooms connect.'],
  ['Utilities', 'Trace supply pipes, drains and electrical circuits across floors. Review fire safety and airflow alongside the layout, then flag potential clashes for your engineers.'],
  ['Finishes & costs', 'Choose flooring and wall finishes, review the quantities calculated from the plan and download an itemised bill of quantities as a spreadsheet.'],
  ['Sustainability', 'Estimate water use, embodied carbon and rooftop solar potential. Review accessibility and see where your design could improve.'],
  ['Project reports', 'Bring your brief, floor areas, finishes and cost estimate together in a PDF to share with your architect.'],
]

const examples = [
  ['Floor plan', '07-plan-review', 'Dimensioned floor plan with a site boundary and parking space', 'Start at the entrance. Follow the door swings and check how much space each room has.'],
  ['Furnished cutaway', '10-3d-cutaway', 'Roof removed to show furniture and circulation', 'With the roof off, follow the path between rooms. Is there enough space to walk around the furniture?'],
  ['Exploded view', '11-exploded-view', '3D walls and openings separated from the floor slab', 'Separate the walls from the floor to see where the doors and windows sit on the plan.'],
]

function ProjectStudy() {
  const [view, setView] = useState(0)
  return <section className="fs-example">
    <div>
      <div className="fs-label">From the workspace</div>
      <h2>One plan,<br/><em>three views.</em></h2>
      <p aria-live="polite">{examples[view][3]}</p>
      <div role="group" aria-label="Example views">
        {examples.map(([name],i) => <button key={name} aria-pressed={i === view} onClick={() => setView(i)}>
          {name}<ArrowUpRight size={18}/>
        </button>)}
      </div>
    </div>
    <div className="fs-viewport">
      {examples.map(([,file,alt],i) => <img key={file} src={'/tour/'+file+'.webp'} loading="lazy"
        alt={alt} aria-hidden={view !== i} />)}
    </div>
  </section>
}

function Wordmark() {
  return <svg className="fs-wordmark" viewBox="0 0 1000 108" aria-label="Formstead" role="img">
    <text x="-7" y="104" fontSize="143" textLength="1009" lengthAdjust="spacingAndGlyphs" fill="currentColor">FORMSTEAD</text>
  </svg>
}
function ProjectLink() {
  return <a className="fs-start" href="/workspace">Start a project <ArrowUpRight size={17} strokeWidth={1.8}/></a>
}

export function Landing() {
  const root = useRef<HTMLDivElement>(null)
  const [menu, setMenu] = useState(false)
  const [active, setActive] = useState(0)
  const [tourReady,setTourReady]=useState(false)
  const [chapter, setChapter] = useState(0)
  const [step,setStep] = useState(0)
  const design = useSampleDesign()
  const [expanded, setExpanded] = useState(0)

  useLayoutEffect(() => {
    const el = root.current!
    const get = (selector: string) => el.querySelector<HTMLElement>(selector)!
    const tour = get('#tour')
    const stage = get('.fs-stage')
    const onReady = () => setTourReady(true)
    const house = startTour(get('.fs-desk'),onReady)
    const lounge = createLoungeShot(get('.fs-lounge'),onReady)
    const hero = get('.fs-hero')
    const sections = navigation.map(name => get('#' + name.toLowerCase()))
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let w = 0, h = 0, span = 0
    let positions: number[] = []
    let frame = 0, last = 0, current = 0, speed = 0
    let previous = -1, index = -1, section = 0
    function render(time: number) {
      frame = 0
      if(document.hidden)return
      const offset=window.scrollY
      const target=clamp(offset/span)
      const dt = Math.max(0, Math.min(64, time - last))
      last = time
      const lag = Math.abs(target-current)*span/Math.max(1,h)
      const nextPosition = followScroll(current,target,speed,dt,lag)
      current = motion.matches ? target : nextPosition.value
      speed = motion.matches ? 0 : nextPosition.speed
      if (current !== target) frame = requestAnimationFrame(render)
      const t = motion.matches ? 0 : current
      if (previous !== t && scrollY < span + h) {
        if (!lounge.render(t,w,h)) house.render(t,w,h)
        previous = t
        const next = chapters.reduce((best,stop,i) =>
          Math.abs(stop.at-t)<Math.abs(chapters[best].at-t)?i:best,0)
        if (index !== next) {
          index = next
          setChapter(next)
        }
        hero.style.opacity = String(1-ease(.003,.036,t))
        hero.style.visibility = t < .036 ? 'visible' : 'hidden'
      }
      const nextSection = positions.reduce((s, top, i) => scrollY >= top - h * .4 ? i : s, 0)
      if (nextSection !== section) {
        section = nextSection
        setActive(section)
      }
    }
    const update = () => {
      if (!frame) {
        last = performance.now() - 16
        frame = requestAnimationFrame(render)
      }
    }
    function resize() {
      w = stage.offsetWidth
      h = stage.offsetHeight
      span = Math.max(1, tour.offsetHeight - h)
      positions = sections.map(s => s.offsetTop)
      previous = -1
      speed = 0
      current = clamp(scrollY / span)
      update()
    }
    // The homepage mounts asynchronously, after the browser's fragment lookup.
    const destination=document.getElementById(location.hash.slice(1))
    if(destination && el.contains(destination))destination.scrollIntoView({behavior:'instant'})
    // Preview links use the original stops, without adding any scroll distance.
    const preview = location.hash === '#kitchen' ? 'Kitchen' :
      location.hash === '#living-room' ? 'Living room' : undefined
    if (preview && !motion.matches) {
      const stop = chapters.find(item => item.place === preview)!
      window.scrollTo({ top: stop.at * (tour.offsetHeight - stage.offsetHeight), behavior:'instant' })
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(el)
    observer.observe(stage)
    window.addEventListener('scroll', update, { passive:true })
    document.addEventListener('visibilitychange', update)
    motion.addEventListener('change', resize)
    return () => {
      lounge.dispose()
      house.dispose()
      observer.disconnect()
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', update)
      document.removeEventListener('visibilitychange', update)
      motion.removeEventListener('change', resize)
    }
  }, [])

  const jump = (i: number) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.getElementById('studio')?.scrollIntoView()
      return
    }
    const tour = root.current!.querySelector<HTMLElement>('#tour')!
    const span = tour.offsetHeight - tour.firstElementChild!.clientHeight
    window.scrollTo({top: span * chapters[i].at, behavior: 'smooth'})
  }

  return <div className="fs" ref={root} onKeyDown={e => {if (e.key === 'Escape') setMenu(false)}}>
    <a className="studio-skip" href="#studio">Skip to the studio</a>
    <header className={'fs-header' + (active ? ' scrolled' : '') + (menu ? ' open' : '')}>
      <a href="#tour" onClick={() => setMenu(false)} className="fs-brand">
        <svg viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M2 33V12L18 3l16 9v21M9 33V16l12-6.5 6 3.5M9 22l12-6.5V33M27 19v14"/>
        </svg>Formstead
      </a>
      <nav aria-label="Portfolio">{navigation.map((name, i) => <a key={name} href={'#' + name.toLowerCase()} aria-current={i === active ? 'location' : undefined} onClick={() => setMenu(false)}>{name==='Plot'?'Calculator':name}</a>)}</nav>
      <ProjectLink/>
      <button className="fs-menu" onClick={() => setMenu(!menu)} aria-label={menu ? 'Close navigation' : 'Open navigation'} aria-expanded={menu}>{menu ? <X/> : <Menu/>}</button>
    </header>
    <main>
      <section id="tour" aria-label="Two-storey house walkthrough">
        <div className="fs-stage">
          <div className="fs-desk" role="img" aria-label={tourReady ? chapters[chapter].caption : chapters[0].caption} />
          <div className="fs-lounge" aria-hidden="true" />
          <div className="fs-vignette" />
          <div className="fs-caption fs-hero">
            <h1><Wordmark/></h1>
            <div className="fs-bottom">
              <p>Two floor plans. <em>One villa.</em></p>
              <button className="fs-next" onClick={() => jump(1)}>Scroll to build <span><ArrowDown size={21} strokeWidth={1.5}/></span></button>
            </div>
          </div>
          {chapter > 0 && !tourReady && <div className="fs-location" role="status">Preparing walkthrough…</div>}
          {chapter > 0 && tourReady && <div className="fs-location" key={chapter}>
            <span>{String(chapter+1).padStart(2,'0')}</span> {chapters[chapter].place}
            <p>{chapters[chapter].caption}</p>
          </div>}
          <div className="fs-stops" aria-label="Tour stops">
            {chapters.map(({place},i) => <button key={place} aria-label={'Go to ' + place} aria-current={i===chapter?'step':undefined} onClick={() => jump(i)}><span/></button>)}
          </div>
        </div>
      </section>
      <InteriorStory/>
      <section id="studio">
        <div className="fs-label">Formstead AI design studio</div>
        <h2>Design a villa around <em>your plot</em> and the way you live.</h2>
        <div className="studio-paths">
          <a href="/workspace"><span>01 / New project</span><strong>Start with a plot <ArrowUpRight/></strong><p>Set the site dimensions, choose rooms and compare layouts.</p></a>
          <a href="/workspace/existing?input=drawing"><span>02 / Existing home</span><strong>Bring your plan <ArrowUpRight/></strong><p>Import a drawing, check its scale and explore changes.</p></a>
        </div>
      </section>
      <DesignComparison/>
      <section id="process" className="studio-section">
        <div className="studio-intro">
          <div className="fs-label">The process</div>
          <h2>From plot<br/>to <em>home.</em></h2>
          <div className="studio-steps" role="group" aria-label="Project stages">
            {process.map(([title],i)=><button key={title} aria-pressed={i===step} onClick={()=>setStep(i)}>
              <small>0{i+1}</small>{title}<ArrowUpRight/>
            </button>)}
          </div>
        </div>
        <figure aria-live="polite">
          <img key={step} className={'studio-photo'+(step===1?' drawing':'')} src={process[step][2]} alt={process[step][3]} loading="lazy" decoding="async"/>
          <figcaption><strong>{process[step][0]}</strong><p>{process[step][1]}</p></figcaption>
        </figure>
      </section>
      <section id="features">
        <div className="fs-label">Studio features</div>
        {features.map(([label,body],i) => <div className="fs-feature" key={label}>
          <h3><button onClick={event => {
            const heading=event.currentTarget
            setExpanded(expanded === i ? -1 : i)
            requestAnimationFrame(()=>{
              if(heading.getBoundingClientRect().top<80)heading.scrollIntoView({block:'start'})
            })
          }} aria-expanded={expanded === i} aria-controls={'detail-'+i}>
            <small>0{i+1}</small>{label}<Plus strokeWidth={1.3}/>
          </button></h3>
          <div hidden={expanded !== i} id={'detail-'+i}>
            <FeatureDemo design={design} index={i} body={body} jump={jump}/>
          </div>
        </div>)}
      </section>
      <ProjectStudy/>
      <PlotSize/>
      <Questions/>
      <section className="fs-call">
        <img src="/tour/exterior.webp" alt="Garden approach to the bungalow at dusk" loading="lazy"/>
        <div><h2>Plan your<br/><em>own home.</em></h2><ProjectLink/></div>
      </section>
    </main>
    <footer>
      <div className="studio-links"><a href="#designs">Compare designs</a><a href="#plot">Plot calculator</a><a href="#questions">FAQs</a><a href="/workspace/existing">Existing plans</a><a href="/modern-house-designs/CREDITS.md">Image credits</a></div>
      <div><p>Formstead provides concept designs and feasibility estimates. Have a licensed architect and engineers review your plans before permitting or construction.</p>
        <a className="fs-link" href="#tour">Back to top <ArrowUp size={17}/></a>
      </div>
      <Wordmark/>
    </footer>
  </div>
}
