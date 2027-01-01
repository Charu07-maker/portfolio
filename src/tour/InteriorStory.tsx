import {useLayoutEffect, useRef, useState} from 'react'
import {ArrowDown, Check, Droplets, Flame, RotateCcw, Wind, Zap} from 'lucide-react'
import {clamp, ease, followScroll} from './progress'
import {detailStep, finishDemo, steps, stops} from './detailProgress'
import bounds from './finishBounds.json'
import paths from './servicePaths.json'
import './interiorStory.css'

const base='/tour/detail/'
const finishes=[
  ['Walls', 'Warm ivory', 'Sage', 'Clay'],
  ['Tiles', 'Travertine', 'Grey stone', 'Terracotta'],
  ['Vanity', 'Teak ply', 'Dark walnut', 'Golden teak'],
  ['Basin', 'Porcelain round', 'Charcoal oval', 'Sandstone square'],
  ['Taps', 'Brushed brass', 'Chrome', 'Graphite'],
  ['Lighting', 'Daylight', 'Evening', 'Cool white'],
]
const surfaces = ['wall','floor','vanity','basin','tap'] as const
const systems=[
  {name:'Plumbing', icon:Droplets, lines:['supply','drain'], text:'Blue lines carry water from the roof tank. Orange lines show where wastewater leaves the house.'},
  {name:'Electrical', icon:Zap, lines:['power'], text:'Follow the yellow lines from the distribution board to each floor.'},
  {name:'Fire safety', icon:Flame, lines:['alarm'], text:'Red lines connect the alarm points in the rooms and hallway.'},
  {name:'Ventilation', icon:Wind, lines:['air'], text:'Mint green lines trace the path of fresh air between openings on opposite walls.'},
] as const

function Bathroom({choices}:{choices:number[]}) {
  return <div className="id-room" data-light={choices[5]}>
    <img src={base+'bath0.webp'} alt="Floating vanity with a backlit mirror and a vessel basin" decoding="async"/>
    {surfaces.map((name,i)=>{
      const [left,top,width,height]=bounds[name]
      return [1,2].map(k=><img alt="" key={name+k} decoding="async" src={base+name+k+'.webp'}
        style={{left:left+'%',top:top+'%',width:width+'%',height:height+'%',opacity:choices[i]===k?1:0}}/>)
    })}
  </div>
}

function Plumbing({step}:{step:number}){
  return <div className="id-pipe" aria-hidden="true" data-line={step===2?'drain':'supply'}>
    <img className="id-wall" decoding="async" alt="" src={base+'plate.webp'}/>
    <div className="id-assembly">
      <img decoding="async" alt="" src={base+'fittings.webp'}/>
      <svg viewBox="0 0 1500 1000" fill="none">
        <defs>
          <linearGradient id="id-water" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#215466" stopOpacity=".52"/>
            <stop offset=".24" stopColor="#f2ffff" stopOpacity=".62"/>
            <stop offset=".5" stopColor="#9ed9eb" stopOpacity=".25"/>
            <stop offset=".8" stopColor="#39869e" stopOpacity=".48"/>
            <stop offset="1" stopColor="#e0fcff" stopOpacity=".53"/>
          </linearGradient>
          <clipPath id="id-window"><rect x="498" y="277" width="34" height="218" rx="5"/></clipPath>
        </defs>
        <g clipPath="url(#id-window)" className="id-feed">
          <rect x="498" y="277" width="34" height="218" fill="url(#id-water)"/>
          <g className="id-bubbles" stroke="#ebfcff" strokeOpacity=".8">
            {[0,1,2,3].map(i=><g key={i} transform={'translate(0 '+(i*110)+')'}>
              <ellipse cx="524" cy="102" rx="2.3" ry="3.2"/>
              <circle cx="506" cy="138" r="1.35"/>
              <ellipse cx="513" cy="166" rx="1.9" ry="2.6"/>
              <circle cx="507" cy="174" r="1.4"/>
            </g>)}
          </g>
        </g>
        {paths.pipe.map((d,i)=><g key={i} className={i?'id-drain':'id-feed'}>
          <path d={d} stroke="currentColor" strokeWidth={i?18:12} opacity=".23"/>
          <path className="id-current" d={d} stroke="currentColor" strokeWidth={i?8:6} strokeLinecap="round"/>
        </g>)}
      </svg>
    </div>
  </div>
}

function Cutaway({system}:{system:number}){
  return <div className="id-model">
    <img src={base+'network.webp'} alt="Two floors of the villa separated to show service routes" decoding="async"/>
    <svg viewBox="0 0 1500 1000" fill="none" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      {systems[system].lines.map(name=><g key={name} className={'id-route '+name}>
        {paths[name].map((d,i)=>{
          const [x,y]=d.slice(1).split(' ')[0].split(',')
          return <g key={i}>
            <path d={d} stroke="#392c21" strokeOpacity=".49" strokeWidth="11"/>
            <path d={d} stroke="currentColor" strokeWidth="7"/>
            <path className="id-current" stroke="#fffaf1" strokeWidth="3" d={d}/>
            <circle cx={x} cy={y} r="9" fill="currentColor" stroke="#fff" strokeWidth="2"/>
          </g>
        })}
      </g>)}
    </svg>
  </div>
}

export function InteriorStory(){
  const root=useRef<HTMLElement>(null)
  const [ready,setReady]=useState(false)
  const [step,setStep]=useState(0)
  const [demo,setDemo]=useState(()=>finishDemo(0))
  const [custom,setCustom]=useState<ReturnType<typeof finishDemo>|null>(null)
  const [system,setSystem]=useState(0)
  const {active,choices}=custom??demo
  const reducedStep=useRef(0)
  const update=useRef<()=>void>(()=>{})
  useLayoutEffect(()=>{
    const section=root.current!
    // React mounts after initial fragment navigation on a direct link.
    if(location.hash==='#interiors'&&scrollY===0)section.scrollIntoView({behavior:'instant'})
    const stage=section.firstElementChild as HTMLElement
    const motion=matchMedia('(prefers-reduced-motion: reduce)')
    let frame=0, last=0, span=1, top=0, pos=0, speed=0, visible=false
    let previous=-1,lastKey='',lastPos=-1,stageHeight=1
    function paint(t:number){
      if(t===lastPos)return
      lastPos=t
      const next=detailStep(t)
      if(next!==previous){setStep(next);previous=next}
      const example=finishDemo(t)
      const key=example.choices.join('')
      if(key!==lastKey){setDemo(example);lastKey=key}
      const zoom=ease(.51,.635,t)
      const reveal=ease(.552,.65,t)
      const shift=ease(.701,.817,t)
      const pull=ease(.851,.947,t)
      const css=stage.style
      css.setProperty('--room-zoom',String(1+.048*ease(.02,.5,t)+zoom*.52))
      css.setProperty('--room-fade',String(1-reveal))
      css.setProperty('--reveal',String(reveal*119)+'%')
      css.setProperty('--pipe-opacity',String(reveal*(1-pull)))
      css.setProperty('--slide',String(-shift*27)+'%')
      css.setProperty('--back-slide',String(-shift*24.8)+'%')
      css.setProperty('--dolly',String(1.1+.09*ease(.61,.82,t)-.19*pull))
      css.setProperty('--model-opacity',String(pull))
      css.setProperty('--model-scale',String(1.29-.29*pull))
      css.setProperty('--played',String(t))
    }
    function render(time:number){
      frame=0
      if(!visible||document.hidden)return
      const target=motion.matches?stops[reducedStep.current]:clamp((scrollY-top)/span)
      const state=followScroll(pos,target,speed,time-last,Math.abs(pos-target)*span/stageHeight)
      pos=motion.matches?target:state.value
      speed=motion.matches?0:state.speed
      last=time
      paint(pos)
      if(pos!==target)frame=requestAnimationFrame(render)
    }
    function schedule(){
      if(visible&&!frame){last=performance.now()-16;frame=requestAnimationFrame(render)}
    }
    function resize(){
      top=section.getBoundingClientRect().top+scrollY
      stageHeight=Math.max(1,stage.clientHeight)
      span=Math.max(1,section.offsetHeight-stageHeight)
      pos=motion.matches?stops[reducedStep.current]:clamp((scrollY-top)/span)
      speed=0
      schedule()
    }
    update.current=schedule
    const observer=new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting
      if(visible){setReady(true);resize()}
    },{rootMargin:'160% 0px'})
    observer.observe(section)
    const sizes=new ResizeObserver(resize)
    sizes.observe(section)
    sizes.observe(stage)
    const inView=new IntersectionObserver(([entry])=>{
      stage.classList.toggle('id-seen',entry.isIntersecting)
    })
    inView.observe(stage)
    window.addEventListener('scroll',schedule,{passive:true})
    document.addEventListener('visibilitychange',schedule)
    motion.addEventListener('change',resize)
    return ()=>{
      observer.disconnect()
      sizes.disconnect()
      inView.disconnect()
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll',schedule)
      document.removeEventListener('visibilitychange',schedule)
      motion.removeEventListener('change',resize)
    }
  },[])
  function jump(index:number){
    const el=root.current!
    const span=el.offsetHeight-el.firstElementChild!.clientHeight
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
    reducedStep.current=index
    if(reduced)update.current()
    else window.scrollTo({top:scrollY+el.getBoundingClientRect().top+stops[index]*span,behavior:'smooth'})
  }
  const selected=finishes[active]
  return <section ref={root} id="interiors" aria-label="Bathroom finishes and concealed services">
    <div className="id-stage" data-step={step}>
      {ready&&<div className="id-media" aria-hidden="true">
        <Bathroom choices={choices}/>
        <Plumbing step={step}/>
        <Cutaway system={system}/>
      </div>}
      <div className="id-shade"/>
      <div className="id-copy" key={step}>
        {step===0?<><div className="fs-label">Bathroom finishes</div>
          <h2>Try a <em>finish.</em></h2>
          <div className="id-picker">
            <p className="id-hint">{custom?'Reset to resume the scroll preview.':'Scroll to preview or pick a swatch.'}</p>
            <div className="id-choices" role="group" aria-label="Choose a surface">
              {finishes.map(([label],i)=><button key={label} aria-pressed={active===i}
                onClick={()=>setCustom({active:i,choices})}>{label}</button>)}
            </div>
            <div className="id-samples" role="group" aria-label={selected[0]+' finishes'}>
              {selected.slice(1).map((label,k)=><button key={label} aria-label={label} title={label}
                className={'id-sample id-sample-'+active+'-'+k}
                aria-pressed={choices[active]===k} onClick={()=>setCustom({active,choices:choices.map((v,i)=>i===active?k:v)})}>
                {choices[active]===k&&<Check size={18}/>}
              </button>)}
              <span aria-live="polite">{selected[choices[active]+1]}</span>
              {custom&&<button className="id-reset" aria-label="Reset finishes and resume scroll preview" title="Reset finishes and resume scroll preview" onClick={()=>setCustom(null)}><RotateCcw size={16}/></button>}
            </div>
          </div>
        </>:step===3?<><div className="fs-label">Services in 3D</div>
          <h2>Trace a <em>route.</em></h2>
          <div className="id-utilities" role="group" aria-label="Explore another service">
            {systems.map(({name,icon:Icon},i)=><button key={name} aria-label={name} title={name} aria-pressed={system===i} onClick={()=>setSystem(i)}><Icon size={20} strokeWidth={1.5}/></button>)}
          </div>
          <div aria-live="polite"><strong>{systems[system].name}</strong><p>{systems[system].text}</p></div>
        </>:<>
          <div className="fs-label">Beneath the surface</div>
          <h2>{step===1?<>Water <br/><em>supply.</em></>:<em>Drainage.</em>}</h2>
          <p>{step===1?'Follow the blue line from the roof tank through the bathroom wall to the tap.':'Water drains from the basin through the curved trap and into the main waste pipe.'}</p>
        </>}
      </div>
      <div className="id-rail" role="group" aria-label="Interior and plumbing views">
        {steps.map((name,i)=><button key={name} aria-current={i===step?'step':undefined} onClick={()=>jump(i)}><span>0{i+1}</span>{name}</button>)}
        <button className="id-forward" aria-label={step===3?'Continue to studio':'Next view'} onClick={()=>step===3?document.getElementById('studio')?.scrollIntoView():jump(step+1)}><ArrowDown size={19}/></button>
      </div>
    </div>
  </section>
}
