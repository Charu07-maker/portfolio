import { useState } from 'react'
import { ArrowUpRight, ChevronsLeftRight, Plus } from 'lucide-react'

const facades = [
  ['Curved balcony', 'curved_modern', 'Rounded balcony edges soften the corners above the entrance.'],
  ['Vertical fins', 'vertical_fins_modern', 'Tall timber screens frame the windows and break up the width of the house.'],
  ['Cantilever', 'cantilever_modern', 'The upper floor projects out over the entrance, creating a deep shaded edge.'],
  ['Asymmetric roof', 'asymmetric_roof_modern', 'An uneven roofline draws the eye across the upper floor.'],
]

export function DesignComparison() {
  const [pair,setPair]=useState([0,1])
  const [split,setSplit]=useState(50)
  function choose(side:number,value:number){
    const next=[...pair]
    if(next[1-side]===value)next[1-side]=next[side]
    next[side]=value
    setPair(next)
    setSplit(50)
  }
  return <section id="designs" className="studio-section studio-paper">
    <div className="studio-intro">
      <div className="fs-label">Facade studies</div>
      <h2>One house.<br/><em>Four faces.</em></h2>
      <p>The rooms stay in place. Drag the divider to see how the roof, screens and balconies change the street view.</p>
      <div className="studio-choices">
        {pair.map((id,i)=><label key={i}>{i?'Right':'Left'} view
          <select value={id} onChange={e=>choose(i,Number(e.target.value))}>
            {facades.map(([name],j)=><option key={name} value={j}>{name}</option>)}
          </select>
        </label>)}
      </div>
    </div>
    <figure>
      <div className="studio-compare">
        {pair.map((id,i)=><img key={i} src={'/modern-house-designs/'+facades[id][1]+'.webp'}
          loading="lazy" decoding="async" alt={facades[id][0]} width="640" height="400"
          style={i?{clipPath:'inset(0 0 0 '+split+'%)'}:undefined}/>)}
        <div style={{left:split+'%'}}><ChevronsLeftRight aria-hidden="true"/></div>
        <input aria-label="Compare facades" type="range" min="0" max="100" value={split}
          aria-valuetext={split+'% '+facades[pair[0]][0]+', '+(100-split)+'% '+facades[pair[1]][0]}
          onChange={e=>setSplit(Number(e.target.value))}/>
      </div>
      <figcaption aria-live="polite">{pair.map(id=><p key={id}><strong>{facades[id][0]}</strong>{facades[id][2]}</p>)}</figcaption>
    </figure>
  </section>
}

const number=new Intl.NumberFormat('en-IN',{maximumFractionDigits:2})
export function PlotSize(){
  const [measurements,setMeasurements]=useState(['30','40'])
  const [unit,setUnit]=useState('ft')
  const [width,depth]=measurements.map(Number)
  const valid=width>0&&depth>0&&Number.isFinite(width*depth)
  const area=width*depth*(unit==='ft'?.3048**2:1)
  function changeUnit(next:string){
    if(next===unit)return
    const factor=next==='ft'?1/.3048:.3048
    setMeasurements(measurements.map(v=>v?String(+(Number(v)*factor).toFixed(6)):''))
    setUnit(next)
  }
  return <section id="plot" className="studio-section studio-plot">
    <div className="studio-intro">
      <div className="fs-label">Plot calculator</div>
      <h2>Measure<br/><em>your site.</em></h2>
      <p>Enter the street frontage and depth of a rectangular plot. Switch units to convert both dimensions.</p>
      <div className="studio-fields">
        {['Frontage','Depth'].map((label,i)=><label key={label}>{label}
          <input type="number" min="0" step="any" inputMode="decimal" value={measurements[i]}
            onChange={e=>setMeasurements(measurements.map((v,j)=>j===i?e.target.value:v))}/>
        </label>)}
        <label>Units<select value={unit} onChange={e=>changeUnit(e.target.value)}>
          <option value="ft">Feet</option><option value="m">Metres</option>
        </select></label>
      </div>
      <a className="fs-link" href="/workspace">Open project brief <ArrowUpRight size={18}/></a>
    </div>
    <div className="studio-grid" aria-live="polite">
      {valid?<div className="studio-lot" style={{aspectRatio:String(Math.max(.65,Math.min(1.55,width/depth)))}}>
        <span>{number.format(width)} {unit}</span><span>{number.format(depth)} {unit}</span>
        <strong>{number.format(area/.3048**2)} sq ft</strong>
        <small>{number.format(area)} m²</small>
        <b>Street</b>
      </div>:<p>Enter two positive dimensions to see your plot area.</p>}
      <small>Plot area before setbacks · Diagram not to scale</small>
    </div>
  </section>
}

const answers=[
  ['What do I need to start?', 'Start with your plot dimensions, the side that faces the road and a list of rooms. You can refine the brief as you compare layouts.'],
  ['Can I use a drawing I already have?', 'Yes. Choose the existing plan option and set the scale using a known dimension from your drawing.'],
  ['Does the calculator set my project dimensions?', 'The calculator is for a quick area check. Enter the dimensions in your project brief when you’re ready to design.'],
  ['Can I build directly from these plans?', 'Formstead produces concept designs. Ask a local architect and structural engineer to check site conditions, permissions and construction drawings before building.'],
]
export function Questions(){
  return <section id="questions" className="studio-section studio-paper">
    <div className="studio-intro"><div className="fs-label">Common questions</div><h2>Before<br/><em>you start.</em></h2></div>
    <div>{answers.map(([question,answer],i)=><details key={question}>
      <summary>{question}<Plus aria-hidden="true"/></summary>
      <p>{answer}{i===1&&<> <a href="/workspace/existing">Open an existing plan</a></>}</p>
    </details>)}</div>
  </section>
}
