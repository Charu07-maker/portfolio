import { ShowerHead, BellRing, Lightbulb, Plug, Siren, Radar, Zap } from 'lucide-react'

// Coordinates follow the 1500 × 1000 projection of network.webp.
// Both storeys share a floor plan and differ by a vertical screen offset.
const rise=229.23
function KitchenSink(){
  return <path stroke="#fff4d7" strokeWidth="3" d="M-14 1H14L10 11H-10ZM-9 0V-8A5 5 0 0 1 1 -8V-6M-14 -5H-9M1 -2V-1"/>
}
const devices={
  shower:[ShowerHead,'Shower','#fff4d7'],
  sink:[KitchenSink,'Kitchen sink','#fff4d7'],
  board:[Zap,'Board','#ffd064'],
  lamp:[Lightbulb,'Light','#fff1ad'],
  socket:[Plug,'Socket','#ffab62'],
  detector:[Radar,'Detector','#ff917a'],
  alarm:[BellRing,'Sounder','#ff564e'],
  panel:[Siren,'Panel','#ffcf9e'],
} as const
type Device=keyof typeof devices
type Point=[Device,number,number]
const circuits={
  power:{
    trunk:'M1015 531 L882 495 L1000 375 L592 264 L473 384',
    branches:['M796 319 L696 420','M882 495 L780 467','M592 264 L500 239','M1000 375 L1090 399'],
    points:[['board',1015,531],['lamp',473,384],['lamp',696,420],['lamp',1090,399],['socket',500,239],['socket',780,467]] as Point[],
    junctions:[[592,264],[796,319],[882,495],[1000,375]],
    link:[1015,531]
  },
  alarm:{
    trunk:'M450 376 L698 443 L813 327 L1063 394',
    branches:['M698 443 L826 478 L1010 528','M941 361 L872 431 L967 457'],
    points:[['detector',450,376],['detector',698,443],['detector',1063,394],['detector',967,457],['alarm',813,327],['alarm',826,478]] as Point[],
    junctions:[[941,361],[872,431]],
    link:[1010,528]
  }
}

export function ServiceKey({system}:{system:number}){
  if(!system)return null
  const keys:Device[]=system===1?['board','lamp','socket']:['detector','alarm','panel']
  return <div className="id-service-key">
    {system===3?<><span><i/>Fresh air in</span><span><i/>Air out</span></>:keys.map(key=>{
      const [Icon,label,color]=devices[key]
      return <span key={key}><Icon size={17} color={color}/>{label}</span>
    })}
  </div>
}

function Route({d,color,width=7}:{d:string,color:string,width?:number}){
  return <g>
    <path d={d} stroke="#291f17" strokeOpacity=".63" strokeWidth={width+4}/>
    <path d={d} stroke={color} strokeWidth={width}/>
    <path d={d} className="id-current" stroke="#fff" strokeWidth="3"/>
  </g>
}

function DevicePin({type,x,y}:{type:Device,x:number,y:number}){
  const [Icon,,color]=devices[type]
  return <g transform={'translate('+x+' '+y+')'}>
    <circle r="25" fill="#201f1b" stroke={color} strokeWidth="4"/>
    <Icon className="id-device" x="-16" y="-16" size={32} color={color} strokeWidth={2}/>
  </g>
}

function AirPath({vertical,lower=false}:{vertical:boolean,lower?:boolean}){
  const start=vertical?[605,552]:[333,350]
  const end=vertical?(lower?[832,288]:[842,166]):[1090,516]
  const incoming=vertical?'M605 552 Q683 485 752 410':'M333 350 Q476 385 620 407'
  const outgoing=vertical?(lower?'M752 410 Q804 355 832 288':'M752 410 Q803 355 814 285 L842 166'):'M620 407 Q860 445 1090 516'
  const mint='#77f6d1',blue='#72c7ff'
  const arrows=vertical?[[677,486,-45],...(lower?[[827,299,-66]]:[[804,327,-71],[839,177,-77]])]:[[465,379,12],[580,401,9],[874,458,14],[1079,513,17]]
  return <g>
    <Route d={incoming} color={mint} width={11}/>
    <Route d={outgoing} color={blue} width={11}/>
    {arrows.map(([x,y,a],i)=><path key={x} transform={'translate('+x+' '+y+') rotate('+a+')'}
      d="M18 0L-13 -15L-6 0L-13 15Z" fill={i<(vertical?1:2)?mint:blue} stroke="#17292b" strokeWidth="3"/>)}
    {[start,end].map(([x,y],i)=><g key={x} transform={'translate('+(x+(i?63:-47))+' '+y+')'}>
      <rect x={i?-47:-36} y="-24" width={i?94:72} height="48" rx="12" fill={i?blue:mint} stroke="#162827" strokeWidth="3"/>
      <text textAnchor="middle" y="11" fontSize="31" fontWeight="800" fill="#112829">{i?'OUT':'IN'}</text>
    </g>)}
  </g>
}

export function ServiceDiagram({kind}:{kind:'power'|'alarm'|'air'}){
  if(kind==='air')return <>{[rise,0].map(y=><g key={y} transform={'translate(0 '+y+')'}>
    <AirPath vertical={false}/><AirPath vertical lower={y>0}/>
  </g>)}</>
  const {trunk,branches,points,junctions,link:[x,y]}=circuits[kind]
  const color=kind==='alarm'?'#ff6450':'#ffca55'
  return <g>
    <Route d={'M'+x+' '+(y+rise)+'V'+y} color={color} width={9}/>
    {[rise,0].map(offset=><g key={offset} transform={'translate(0 '+offset+')'}>
      <Route d={trunk} color={color}/>
      {branches.map((d,i)=><Route key={d} d={d} color={kind==='power'&&i>0?'#ffab62':color} width={5}/>)}
      {junctions.map(([u,v])=><circle key={u} cx={u} cy={v} r="7" fill="#29251c" stroke={color} strokeWidth="4"/>)}
      {points.map(([type,u,v])=><DevicePin key={u} type={type} x={u} y={v}/>)}
      {kind==='alarm'&&<DevicePin type={offset?'panel':'detector'} x={x} y={y}/>}
    </g>)}
  </g>
}

export const waterViews=[
  ['Both','Blue pipes feed both floors. Orange drains join at the inspection chamber and flow to the outlet.'],
  ['Supply','Follow the roof tank down to each floor, then across to the showers and sinks.'],
  ['Drainage','Follow the fixture traps down the two stacks to the inspection chamber and waste outlet.']
] as const

const water='#74d9ff',waste='#ffab63'
function FlowArrow({x,y,a,color}:{x:number,y:number,a:number,color:string}){
  return <path transform={'translate('+x+' '+y+') rotate('+a+')'} d="M15 0L-10 -13L-5 0L-10 13Z" stroke="#202326" strokeWidth="3" fill={color}/>
}

function PipeLabel({x,y,label,color,width}:{x:number,y:number,label:string,color:string,width:number}){
  return <g transform={'translate('+x+' '+y+')'}>
    <rect x={-width/2} y="-22" width={width} height="44" rx="11" fill="#1a1c1b" stroke={color} strokeWidth="2.5"/>
    <text textAnchor="middle" fill={color} fontFamily="Arial,sans-serif" fontWeight="700" fontSize="25" y="9">{label}</text>
  </g>
}

export function PlumbingDiagram({view}:{view:number}){
  const supply=view!==2,drain=view!==1
  return <g className="id-plumbing">
    {drain&&<g>
      {/* The two stacks collect the fixture branches before meeting outside. */}
      {['M494 340V742L418 819L607 875','M1040 511V820L905 938L607 875','M607 875L555 935'].map(d=>
        <Route key={d} d={d} color={waste} width={10}/>)}
      {[[494,443,90],[494,587,90],[481,837,17],[1040,556,90],[969,882,139],[738,907,194],[572,915,131]].map(([x,y,a])=>
        <FlowArrow key={y} x={x} y={y} a={a} color={waste}/>)}
      <circle cx="607" cy="875" r="17" stroke={waste} strokeWidth="5" fill="#24201c"/>
      <path d="M599 875H615M607 867V883" stroke={waste} strokeWidth="3"/>
      <PipeLabel x={595} y={808} label="Chamber" width={146} color={waste}/>
      <PipeLabel x={483} y={935} label="OUTLET" width={146} color={waste}/>
    </g>}
    {supply&&<g>
      <Route d="M551 167L539 179V694" color={water} width={10}/>
      <circle cx="551" cy="167" r="10" fill={water} stroke="#163445" strokeWidth="3"/>
      <PipeLabel x={713} y={119} label="ROOF TANK" width={177} color={water}/>
      {[228,391,578].map(y=><FlowArrow key={y} x={539} y={y} a={90} color={water}/>)}
    </g>}
    {/* Bring the lower distribution run forward into the visible ground-floor
        opening. A simple copy offset by the storey height sits behind the slab. */}
    <PipeLabel x={972} y={225} label="UPPER FLOOR" width={215} color="#fff1d5"/>
    <PipeLabel x={740} y={590} label="GROUND FLOOR" width={234} color="#fff1d5"/>
    {drain&&<>
      <Route d="M423 663V701Q423 717 439 717H450L494 742" color={waste}/>
      <Route d="M696 765V791Q696 804 712 804L932 866L977 831" color={waste}/>
      <Route d="M934 801V820Q934 836 950 836L1040 820" color={waste}/>
      <FlowArrow x={806} y={831} a={16} color={waste}/>
      <FlowArrow x={1007} y={826} a={-10} color={waste}/>
      {[ [494,742],[1040,820],[977,831] ].map(([cx,cy])=><circle key={cx} cx={cx} cy={cy} r="10" fill={waste} stroke="#412819" strokeWidth="3"/>)}
    </>}
    {supply&&<>
      <Route d="M539 694L423 663" color={water} width={10}/>
      <Route d="M539 694L934 801" color={water} width={10}/>
      <Route d="M735 747L696 765" color={water}/>
      <FlowArrow x={466} y={675} a={195} color={water}/>
      <FlowArrow x={629} y={718} a={15} color={water}/>
      <FlowArrow x={839} y={775} a={15} color={water}/>
      {[ [539,694],[735,747] ].map(([cx,cy])=><circle key={cx} cx={cx} cy={cy} r="10" fill={water} stroke="#163445" strokeWidth="3"/>)}
    </>}
    <DevicePin type="shower" x={423} y={663}/>
    <DevicePin type="sink" x={696} y={765}/>
    <DevicePin type="shower" x={934} y={801}/>
    <g>
      {drain&&<>
        <Route d="M600 226V261Q600 278 616 278H627L566 340H494" color={waste}/>
        <Route d="M811 353V387Q811 403 827 403H838L1040 458V511" color={waste}/>
        <Route d="M1113 365V406Q1113 422 1129 422L1040 511" color={waste}/>
        <FlowArrow x={940} y={431} a={15} color={waste}/>
        <FlowArrow x={1085} y={466} a={135} color={waste}/>
        <FlowArrow x={594} y={312} a={135} color={waste}/>
        {[ [494,340],[1040,511] ].map(([cx,cy])=><circle key={cx} cx={cx} cy={cy} r="9" stroke="#412819" strokeWidth="3" fill={waste}/>)}
      </>}
      {supply&&<>
        <Route d="M539 286L600 226L1113 365" color={water}/>
        <Route d="M865 298L811 353" color={water}/>
        {[ [539,286],[865,298] ].map(([cx,cy])=><circle key={cx} cx={cx} cy={cy} r="9" stroke="#163445" strokeWidth="3" fill={water}/>)}
        <FlowArrow x={721} y={259} a={15} color={water}/>
        <FlowArrow x={979} y={329} a={15} color={water}/>
        <FlowArrow x={842} y={321} a={135} color={water}/>
      </>}
      <DevicePin type="shower" x={600} y={226}/>
      <DevicePin type="sink" x={811} y={353}/>
      <DevicePin type="shower" x={1113} y={365}/>
    </g>
  </g>
}
