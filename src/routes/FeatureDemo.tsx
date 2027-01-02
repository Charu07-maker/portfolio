import { useState } from 'react'
import { ArrowUpRight, Download } from 'lucide-react'

const options = [
  [], ['Living','Kitchen','Bedroom'], ['Exterior','Living room','Balcony'],
  ['Water','Power','Airflow'], ['Oak','Slate','Terrazzo'], [], []
]
const rooms = [
  [0,0,160,144], [160,0,80,144], [0,144,144,156]
]
const routes = ['M258 45H185V230H224','M-20 74H80V222H182V80H225','M-18 110H104V260H262']
const tones = ['#85cde5','#ffce83','#9ad6b3']
const feet=(n:number)=>Math.floor(n/12)+'′'+(n%12?n%12+'″':'')
const rates = [180,115,155]

export function useSampleDesign(){
  const [coverage,setCoverage]=useState(60)
  const [panels,setPanels]=useState(8)
  const [finish,setFinish]=useState(0)
  return {coverage,setCoverage,panels,setPanels,finish,setFinish}
}

type DemoProps={index:number,body:string,jump:(stop:number)=>void,design:ReturnType<typeof useSampleDesign>}
export function FeatureDemo({index:i,body,jump,design}:DemoProps){
  const {coverage,setCoverage,panels,setPanels,finish,setFinish}=design
  const [selection,select]=useState(0)
  const s=i===4?finish:selection
  const [x,y,w,h]=rooms[s]
  const cost=(rates[finish]*160).toLocaleString('en-IN')
  const report=['Sample design summary','Plot  30 × 40 ft','Footprint  '+coverage*12+' sq ft',
    'Living room  160 sq ft','Floor  '+options[4][finish]+' · ₹'+cost+' materials only',
    'Solar  '+panels+' × 400 W','Illustrative figures only']
  const value=[
    coverage*12+' sq ft footprint',w*h/144+' sq ft',[ 'Garden approach','Ground floor','Upper floor'][s],
    ['Kitchen to bath','Lighting circuit','Cross ventilation'][s],
    '₹'+cost+' for 160 sq ft',(panels*.4).toFixed(1)+' kW peak','Sample design summary'
  ][i]
  const note=[
    '30 × 40 ft plot · '+(1200-coverage*12)+' sq ft open',
    feet(w)+' × '+feet(h)+' · Sample plan','Jump to this stop in the villa',
    'Illustrative service route','Sample rate ₹'+rates[finish]+'/sq ft · Materials only',
    '400 W per panel · Rated capacity','Uses your coverage, flooring and solar choices'
  ][i]
  return <div className="fd">
    <div className="fd-info">
      <p>{body}</p>
      {i===0||i===5?<label>{i===0?'Site coverage · '+coverage+'%':panels+' solar panels'}
        <input type="range" min={i===0?30:1} max={i===0?75:12} step={i===0?5:1}
          value={i===0?coverage:panels} onChange={e=>(i===0?setCoverage:setPanels)(+e.target.value)}/>
      </label>:i===6?<a download="formstead-sample.txt" href={'data:text/plain;charset=utf-8,'+encodeURIComponent(report.join('\n'))}>Download sample (.txt) <Download/></a>:
        <div className="fd-options">{options[i].map((name,k)=>
          <button key={name} aria-pressed={s===k} onClick={()=>(i===4?setFinish:select)(k)}>{name}</button>)}</div>}
      {i===2&&<button className="fd-go" onClick={()=>jump([3,6,12][s])}>Visit {options[i][s].toLowerCase()} <ArrowUpRight/></button>}
      {i===0&&<a href="#plot">Measure your plot <ArrowUpRight/></a>}
    </div>
    <div className="fd-board">
      {i===6?<div className="fd-sheet">{report.slice(1,6).map(row=><div key={row}>{row}</div>)}</div>:
      <svg viewBox="-40 -58 320 412" aria-hidden="true" stroke="currentColor" fill="none" strokeWidth="2">
        {i===0?<g>
          <rect x="-30" y="-50" width="300" height="400" strokeDasharray="7 6"/>
          <rect x="0" y={150-coverage*2.5} width="240" height={coverage*5} fill="#ffdfa938"/>
          <path d="M0 150H240M120 90V210"/>
        </g>:i===5?<g>
          <path d="M-14 0H254V300H-14ZM-14 0L30 42H210L254 0M30 42V258M210 42V258M-14 300L30 258H210L254 300"/>
          {Array.from({length:12},(_,k)=><rect key={k} x={36+k%4*43} y={48+Math.floor(k/4)*70} width="38" height="64" fill={k<panels?'#ffdfa9':'none'} opacity={k<panels?1:.25}/>)}
        </g>:<g>
          {i===4&&<defs><pattern id="floorSample" width={s===0?16:40} height="40" patternUnits="userSpaceOnUse">
            <rect width="40" height="40" fill={['#ab764b','#505958','#dbceb6'][s]} strokeWidth=".6"/>
            {s===2?<path d="M8 4l5 7-8 2zM26 22l6 3-4 5zM10 31l3 4-6 1z" stroke="none" fill="#866a55"/>:s===0?<path d="M4 0Q8 24 3 40M11 0V40" opacity=".3"/>:null}
          </pattern></defs>}
          {i===1&&<rect x={x} y={y} width={w} height={h} fill="#ffdfa944"/>}
          {i===4&&<rect width="160" height="144" fill="url(#floorSample)"/>}
          <path strokeWidth="5" d="M100 0H0V300H240V0H140M160 0V84M160 120V144H0M144 144V182M144 220V300M144 252H240"/>
          <g opacity=".7"><path d="M14 24H42V115H14ZM64 40H100V95H64ZM176 14H226V124H205V36H176ZM10 168H112V276H10ZM36 168V276M10 222H36M158 268H228V286H158Z"/>
          <circle cx="189" cy="195" r="32"/><path d="M189 163V227M157 195H221M166 172L212 218M166 218L212 172"/></g>
          {i===3&&<path key={s} className="fd-route" d={routes[s]} stroke={tones[s]} strokeWidth="6" strokeLinejoin="round"/>}
          {i===2&&<g transform={['translate(120 -30)','translate(80 68)','translate(188 326)'][s]}><circle r="21" fill="#ffdfa942"/><circle r="8" fill="currentColor"/></g>}
        </g>}
      </svg>}
      <div aria-live="polite"><strong>{value}</strong>{note}</div>
    </div>
  </div>
}
