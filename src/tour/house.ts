import * as T from 'three'

export const clamp=(n:number)=>Math.max(0,Math.min(n,1))
export function ease(a:number,b:number,t:number){
  const v=clamp((t-a)/(b-a))
  return v*v*(3-2*v)
}

// All coordinates in metres. +Z is the street. Y is measured from finished floor.
const level=3.4, clear=3.14, stairX=2.48, stairZ=.55, count=20
const turn=Math.PI*2, outer=1.39, opening=1.46, pathRadius=.94
function spiral(u:number,r:number,y=level*u){
  return new T.Vector3(stairX-r*Math.cos(turn*u),y,stairZ-r*Math.sin(turn*u))
}
const plaster=0xf1e6d2, oak=0x99572f, walnut=0x593220, metal=0x282929
const linen=0xf0dfc8, brass=0xd2a163, moss=0x4a6758, marble=0xe7dbca
// x, dividing wall, rear opening, front opening
function wing(upper:number,side:number){
  return upper && side<0 ? [-2.65,-1.45,-2.86,.05] : [side*4.1,0,-2.86,4.14]
}
type Mark=[number,number,number,number,'wall'|'detail'|'glass']
type Surface='matte'|'glass'|'lamp'|'wood'|'stone'|'leaf'|'round'|'soft'
type Batch={matrix:T.Matrix4,color:number}
type Phase={node:T.Group,from:number,to:number,batches:Map<Surface,Batch[]>}

function texture(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void){
  const page=document.createElement('canvas')
  page.width=w;page.height=h
  draw(page.getContext('2d')!)
  const map=new T.CanvasTexture(page)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

function blueprint(marks:Mark[],floor:number){
  return texture(2000,1500,c=>{
    const ink='#213843'
    c.fillStyle='#fffaf0';c.fillRect(0,0,2000,1500)
    c.strokeStyle='#526d7912'
    for(let i=0;i<2000;i+=25){c.strokeRect(i,0,1,1500);c.strokeRect(0,i,2000,1)}
    c.strokeStyle=ink;c.fillStyle=ink;c.lineWidth=2
    c.strokeRect(32,32,1936,1436)
    c.textAlign='center';c.font='bold 27px monospace'
    c.fillText('F O R M S T E A D',241,1418)
    c.fillText(floor?'02    /    UPPER FLOOR':'01    /    GROUND FLOOR',1000,1418)
    c.fillText('14.00 × 10.00 M',1770,1418)
    c.fillRect(32,1360,1936,2)
    c.font='22px monospace'
    c.fillText('14 000',1000,90)
    c.font='bold 43px monospace';c.fillText(floor?'UPPER FLOOR':'GROUND FLOOR',floor?1490:525,87);c.font='22px monospace'
    c.fillRect(300,106,1400,2)
    for(const x of [300,floor?735:590,1410,1700])c.fillRect(x,86,2,93)
    c.fillText(floor?'4 350':'2 900',floor?518:445,151);c.fillText(floor?'6 750':'8 200',floor?1072:1000,151);c.fillText('2 900',1555,151)
    c.fillRect(202,200,2,1000)
    for(const y of [200,700,1200])c.fillRect(166,y,104,2)
    c.fillText('5 000',123,450);c.fillText('5 000',123,950)
    c.fillText('N',1840,137);c.beginPath();c.moveTo(1840,158);c.lineTo(1817,240);c.lineTo(1840,220);c.lineTo(1863,240);c.fill()
    if(floor){
      c.fillStyle='#ecd9bb';c.fillRect(300,555,435,645)
      c.fillStyle='#d3e3dd';c.fillRect(1410,700,290,500)

    }else{
      c.fillStyle='#eadcc5';c.fillRect(590,200,600,400)
      c.fillStyle='#d3e3dd';c.fillRect(590,665,475,510)
    }
    c.fillStyle=ink
    for(const [x,z,w,d,kind] of marks){
      const X=1000+x*100,Z=700+z*100
      c.lineWidth=kind==='glass'?4:2
      if(kind==='wall')c.fillRect(X,Z,w*100,d*100)
      else c.strokeRect(X,Z,w*100,d*100)
    }
    for(const side of [-1,1]){
      const [wx,,rear,front]=wing(floor,side)
      for(const z of [rear,front]){
        const x=1000+100*wx,y=700+100*(z-.5)
        c.beginPath();c.moveTo(x,y);c.arc(x,y,100,side<0?Math.PI:0,Math.PI/2,side<0);c.stroke()
      }
    }
    function label(x:number,z:number,text:string){
      c.font='bold 29px monospace'
      const w=c.measureText(text).width+16
      c.fillStyle='#fffaf0';c.fillRect(1000+100*x-w/2,680+100*z,w,40)
      c.fillStyle=ink;c.fillText(text,1000+100*x,707+100*z)
    }
    label(-5.55,floor?-2.25:-1.02,floor?'BATH 01':'BATH')
    label(5.55,-1.02,floor?'BATH 02':'UTILITY')
    label(floor?-4.7:-5.55,floor?.55:3.45,floor?'SUITE 01':'GUEST')
    label(5.55,3.35,floor?'SUITE 02':'STUDY')
    label(floor?-.5:-1,floor?-3.1:-2.63,floor?'LIBRARY':'KITCHEN')
    label(floor?-.15:-1.25,1,floor?'LOUNGE':'LIVING')
    c.save()
    c.translate(1000+100*stairX,700+100*stairZ)
    c.fillStyle='#dae4e1'
    c.beginPath();c.arc(0,0,outer*100,0,turn);c.fill();c.stroke()
    for(let j=0;j<count;j++){
      const a=Math.PI+turn*j/count
      c.beginPath();c.moveTo(0,0);c.lineTo(outer*100*Math.cos(a),outer*100*Math.sin(a));c.stroke()
    }
    c.lineWidth=4
    c.beginPath();c.arc(0,0,100,Math.PI,turn+2.67);c.stroke()
    c.fillStyle=ink
    c.beginPath()
    if(floor){c.moveTo(-100,18);c.lineTo(-110,-6);c.lineTo(-90,-6)}
    else{c.moveTo(-97,32);c.lineTo(-94,58);c.lineTo(-76,48)}
    c.fill();c.restore()
    label(stairX,stairZ,floor?'DN':'UP')
    if(floor){c.fillStyle='#c4d8ce';c.fillRect(270,1212,1460,116);c.strokeRect(270,1212,1460,116);label(0,5.75,'BALCONY')}
    else label(0,5.55,'↑  ENTRY')
  })
}

export function buildScene(canvas:HTMLCanvasElement){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(52,1,.025,220)
  scene.background=new T.Color(0xf7e7cc)
  const fog=scene.fog=new T.Fog(0xffedd1,23,72)
  const light=new T.HemisphereLight(0xfff6ec,0xffe1c9,1.8)
  scene.add(light)
  const sun=new T.DirectionalLight(0xffecd0,2.15)
  sun.position.set(-10,15,9)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:.5,far:48})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(1536,1536);sun.shadow.normalBias=.018;sun.shadow.bias=-.0002
  scene.add(sun)
  const lamps:T.PointLight[]=[]
  for(const y of [2.43,level+2.43])for(const [x,z] of [[-2,2],[0,-3],[3,2],[-5.5,2],[5.5,2]]){
    const l=new T.PointLight(0xffdcaa,7,7,1.65)
    l.position.set(x,y,z);lamps.push(l);scene.add(l)
  }
  let seed=712
  const random=()=> (seed=seed*16807%2147483647)/2147483647
  const wood=texture(1024,512,c=>{
    c.fillStyle='#f1e7db';c.fillRect(0,0,1024,512)
    for(let i=0;i<5300;i++){
      c.fillStyle=random()<.5?'#582b1421':'#fffadb36'
      c.fillRect(random()*1300-300,random()*512,random()*350,random()*2)
    }
  })
  const rock=texture(512,512,c=>{
    c.fillStyle='#e9e2db';c.fillRect(0,0,512,512)
    for(let i=0;i<25000;i++){
      c.fillStyle=random()<.5?'#46393118':'#fff8ea44'
      c.fillRect(random()*512,random()*512,random()*6,random()*4)
    }
  })
  const materials={
    matte:new T.MeshLambertMaterial(),wood:new T.MeshLambertMaterial({map:wood}),
    stone:new T.MeshLambertMaterial({map:rock}),
    glass:new T.MeshPhongMaterial({transparent:true,opacity:.19,depthWrite:false,shininess:90}),
    lamp:new T.MeshBasicMaterial(),leaf:new T.MeshLambertMaterial(),
    round:new T.MeshLambertMaterial(),soft:new T.MeshLambertMaterial()
  }
  const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(.5,16,12)
  const shapes={matte:cube,wood:cube,glass:cube,stone:cube,lamp:cube,
    leaf:new T.IcosahedronGeometry(.5,1),round:new T.CylinderGeometry(.5,.5,1,24),soft:ball}
  const phases:Phase[]=[]
  function phase(y:number,from:number,to:number):Phase{
    const node=new T.Group()
    node.position.y=y;scene.add(node)
    const entry={node,from,to,batches:new Map<Surface,Batch[]>()}
    phases.push(entry);return entry
  }
  const marks:Mark[][]=[[],[]]
  let floor=0,group=phase(-.46,0,0)
  function box(x:number,y:number,z:number,w:number,h:number,d:number,color:number,surface:Surface='matte',angle=0,roll=0){
    const matrix=new T.Matrix4().compose(new T.Vector3(x,y+h/2,z),
      new T.Quaternion().setFromEuler(new T.Euler(0,angle,roll)),new T.Vector3(w,h,d))
    if(!group.batches.has(surface))group.batches.set(surface,[])
    group.batches.get(surface)!.push({matrix,color})
  }
  function outline(x:number,z:number,w:number,d:number,kind:Mark[4]='detail'){
    marks[floor].push([x-w/2,z-d/2,w,d,kind])
  }
  function wall(x:number,z:number,w:number,d:number){
    outline(x,z,w,d,'wall')
    box(x,0,z,w,clear,d,plaster)
    box(x,.015,z,w+.025,.11,d+.025,walnut,'wood')
    box(x,clear-.09,z,w+.04,.09,d+.04,linen)
  }
  function windowBay(x:number,z:number,w:number,n:number,entry=false){
    outline(x,z,w,.12,'glass')
    const H=2.86
    box(x,H,z,w,clear-H,.18,plaster)
    for(const y of [0,H-.055])box(x,y,z,w,.055,.14,metal)
    for(let i=0;i<=n;i++){
      if(entry&&i===n/2)continue
      box(x-w/2+i*w/n,0,z,.062,H,.13,metal)
    }
    for(let i=0;i<n;i++)if(!entry||Math.abs(i+.5-n/2)>1)
      box(x-w/2+(i+.5)*w/n,.055,z,w/n,H-.11,.025,0x88b8bd,'glass')
  }
  function plant(x:number,z:number,size=1){
    box(x,0,z,.42*size,.46*size,.42*size,0xb6815f,'round')
    box(x,.45*size,z,.39*size,.03*size,.39*size,walnut,'round')
    for(let i=0;i<11;i++){
      const a=i*2.4,r=(.1+random()*.22)*size
      box(x+Math.cos(a)*r,.34*size,z-Math.sin(a)*r,.21*size,(.55+random()*.68)*size,.11*size,
        [0x3e6338,0x657d43,0x294e3e][i%3],'leaf',a,-.3-r)
    }
  }
  function bed(x:number){
    const primary=floor===1&&x<0
    const dz=primary?0:-1.42
    const head=primary?4.02:.4,sign=primary?-1:1
    const fabric=primary?moss:floor?0xa15d42:0x587485
    box(x,.015,2.92+dz,2.55,.02,2.93,0xd4b998,'stone')
    for(let j=0;j<22;j++)box(x-1.22+j*.116,.09,head-sign*.13,.085,2.69,.052,oak,'wood')
    box(x,1.35,head-sign*.04,1.55,.94,.06,walnut)
    box(x,1.4,head,1.45,.84,.04,linen)
    box(x-.21,1.51,head+sign*.03,.61,.61,.036,fabric,'soft')
    box(x+.31,1.58,head+sign*.04,.38,.38,.033,0xd49b68,'soft')
    box(x,.645,head+sign*1.81,1.84,.04,.29,linen)
    for(let j=0;j<3;j++)box(x,.688,head+sign*(1.72+.09*j),1.84,.006,.013,brass)
    outline(x,2.92+dz,1.88,2.2)
    box(x,0,2.92+dz,1.88,.3,2.2,oak,'wood')
    box(x,.3,2.92+dz,1.82,.26,2.15,linen)
    box(x,.55,head+sign*1.52,1.85,.09,1.3,fabric)
    box(x,.12,head,2,.99,.09,walnut,'wood')
    for(const side of [-1,1]){
      outline(x+side*.44,head+sign*.39,.77,.42)
      box(x+side*.44,.56,head+sign*.39,.86,.25,.48,plaster,'soft')
      box(x+side*1.15,0,head+sign*.25,.34,.46,.42,oak,'wood')
      box(x+side*1.15,.46,head+sign*.25,.06,.35,.06,brass,'round')
      box(x+side*1.15,.71,head+sign*.25,.27,.24,.27,linen,'round')
    }
  }
  function lounge(){
    box(-1.7,.008,1.67,3.9,.02,3.45,0xbeb198,'stone')
    for(const side of [-1,1])box(-1.7+side*1.84,.029,1.67,.026,.003,3.39,walnut)
    outline(-3.24,1.65,.97,3.12)
    box(-3.24,.03,1.65,.97,.29,3.12,moss)
    box(-3.65,.25,1.65,.22,.65,3.1,moss)
    for(let j=0;j<3;j++){
      const z=.68+j*.98
      outline(-3.18,z,.8,.96)
      box(-3.16,.32,z,.78,.18,.96,0x83917a)
      box(-3.48,.44,z,.22,.5,.94,0x72816c,'matte',0,-.11)
      box(-3.32,.5,z,.34,.51,.52,j===1?linen:0xc67449,'soft')
    }
    for(const z of [.14,3.16])box(-3.22,.25,z,.94,.42,.14,moss)
    outline(-1.6,1.64,1.13,1.13)
    box(-1.6,.04,1.64,.65,.35,.65,walnut,'round')
    box(-1.6,.39,1.64,1.13,.07,1.13,marble,'round')
    box(-1.5,.46,1.8,.34,.055,.23,moss,'matte',.24)
    box(-1.75,.46,1.45,.18,.29,.18,0xa25f41,'round')
    for(let i=0;i<3;i++){
      box(-3.95,1.28,.52+i*1.06,.055,1.13,.84,walnut)
      box(-3.916,1.32,.52+i*1.06,.025,1.05,.76,[0xb76746,0x968466,0x48665e][i])
      box(-3.89,1.57,.52+i*1.06,.02,.51,.51,linen,'soft')
    }
    plant(-3.63,-.71,.88)
  }
  function kitchen(){
    outline(-.85,-4.53,5.4,.68)
    for(let i=0;i<9;i++){
      const x=-3.25+.6*i
      box(x,0,-4.53,.592,.9,.68,oak,'wood')
      box(x,.76,-4.18,.26,.024,.032,brass)
      box(x,1.68,-4.69,.593,1.23,.39,walnut,'wood')
    }
    box(-.85,.89,-4.51,5.45,.065,.74,marble,'stone')
    box(-.85,.95,-4.87,5.45,.74,.07,marble,'stone')
    box(-.85,1.65,-4.55,5.41,.024,.035,0xffcd86,'lamp')
    box(-1.15,.958,-4.48,.8,.014,.4,metal)
    box(-1.15,.97,-4.7,.035,.38,.035,brass,'round')
    box(-1.15,1.32,-4.56,.035,.034,.3,brass)
    outline(-1,-1.66,3.7,1.1)
    box(-1,0,-1.66,3.42,.93,.89,walnut,'wood')
    for(let j=0;j<43;j++)box(-2.68+j*.08,.04,-1.2,.042,.87,.05,oak,'wood')
    box(-1,.93,-1.66,3.7,.085,1.1,marble,'stone')
    box(-1.8,1.017,-1.78,.85,.016,.5,metal)
    for(let j=0;j<3;j++){
      const x=-2.13+j*1.1
      outline(x,-.69,.45,.45)
      box(x,0,-.69,.33,.045,.33,metal,'round')
      box(x,.04,-.69,.07,.61,.07,metal,'round')
      box(x,.65,-.69,.45,.08,.45,oak,'round')
      box(x,2.28,-1.66,.018,.86,.018,metal,'round')
      box(x,2.13,-1.66,.35,.23,.35,brass,'round')
      box(x,2.11,-1.66,.32,.028,.32,0xffdf9d,'lamp')
    }
    for(let j=0;j<5;j++)box(.12+j*.077,1.02,-1.65+Math.sin(j)*.09,.14,.14,.14,j%2?0xc3562c:0xabbe51,'soft')
  }
  const doors:T.Group[]=[]
  for(floor=0;floor<2;floor++){
    const y=floor*level,t=floor?.225:.045
    group=phase(y-(floor?.26:.46),t,t+.045)
    const depth=floor?.26:.46
    // Leave a clear opening over the full run of stairs.
    function slab(x:number,z:number,w:number,d:number){
      box(x,0,z,w,depth,d,marble)
      const boards=Math.ceil(d/.24)
      for(let i=0;i<boards;i++)box(x,depth,z-d/2+d*(i+.5)/boards,w,.009,d/boards-.004,i%3===0?0xe3bc90:0xdcb18a,'wood')
    }
    if(!floor)slab(0,0,14.2,10.2)
    else {
      const left=stairX-opening,right=stairX+opening
      const rear=stairZ-opening,front=stairZ+opening
      slab((left-7.1)/2,0,left+7.1,10.2)
      slab((right+7.1)/2,0,7.1-right,10.2)
      slab(stairX,(rear-5.1)/2,2*opening,rear+5.1)
      slab(stairX,(front+5.1)/2,2*opening,5.1-front)
      // Fill the square corners and the landing above the first quarter turn.
      const rim=new T.Shape()
      rim.moveTo(-opening,0)
      rim.lineTo(-opening,opening);rim.lineTo(opening,opening)
      rim.lineTo(opening,-opening);rim.lineTo(-opening,-opening)
      rim.lineTo(-opening,0)
      const cut=new T.Path()
      cut.moveTo(0,0);cut.lineTo(0,opening)
      cut.absarc(0,0,opening,Math.PI/2,-Math.PI,true);cut.lineTo(0,0)
      rim.holes.push(cut)
      solid(rim,0,depth+.009,0xdcb18a,group.node)
      box(0,0,5.99,14.9,.26,1.8,marble,'stone')
    }
    group=phase(y,t+.028,t+.114)
    for(const side of [-1,1]){
      // A real opening in the side elevation with a sill and curtain track.
      wall(side*7,-1.98,.2,6.24)
      wall(side*7,4.44,.2,1.32)
      outline(side*7,2.46,.14,2.64,'glass')
      box(side*7,0,2.46,.2,.62,2.64,plaster)
      box(side*7,2.77,2.46,.2,.37,2.64,plaster)
      box(side*7,.62,2.46,.025,2.15,2.64,0x9ec5c6,'glass')
      for(const z of [1.15,2.46,3.77])box(side*7,.62,z,.15,2.15,.06,metal)
      for(const y of [.62,2.71])box(side*7,y,2.46,.19,.06,2.64,metal)
      box(side*6.84,2.89,2.46,.04,.04,3.12,brass)
      for(const z of [1.05,3.51])for(let j=0;j<7;j++)
        box(side*(6.82+.03*(j%2)),.12,z+j*.062,.09,2.76,.085,j%2?0xbdaa8c:linen)
      const [wx,split,rear,front]=wing(floor,side)
      wall((wx+side*7)/2,split,7-Math.abs(wx),.16)
      for(const [a,b] of [[-5,rear-.5],[rear+.5,front-.5],[front+.5,5]])wall(wx,(a+b)/2,.16,b-a)
      for(const z of [rear,front]){
        box(wx,2.32,z,.16,.82,1,plaster)
        for(const edge of [-.5,.5])box(wx,0,z+edge,.2,2.33,.055,walnut)
        box(wx,2.29,z,.2,.06,1.06,walnut)
        box(wx+side*.56,0,z-.48,.96,2.27,.044,oak,'wood')
        box(wx+side*.92,1,z-.44,.14,.045,.055,brass)
      }
      wall(side*6.6,-5,.8,.2)
      windowBay(side*5.35,-5,1.7,2)
      wall(side*4.25,-5,.5,.2)
    }
    wall(-1,-5,6,.2)
    windowBay(3,-5,2,2)
    wall(-5.1,5,3.8,.2)
    wall(3.49,5,.58,.2)
    wall(6.74,5,.52,.2)
    windowBay(0,5,6.4,6,true)
    windowBay(5.13,5,2.7,3)
    for(let j=0;j<11;j++)for(let k=0;k<5;k++){
      const w=.76
      box(-7+w*(k+.5),j*.282,5.115,w-.013,.271,.09+random()*.045,[0xb5997c,0xd0b18c,0xbda489,0xc9b695][Math.floor(random()*4)],'stone')
    }
    for(let j=0;j<11;j++)box(3.39+j*.17,0,5.2,.075,clear,.24,oak,'wood')
    for(let j=0;j<14;j++)box(-6.5+j,3.06,5.55,.11,.06,.11,0xffdea6,'lamp')
    for(let j=0;j<20;j++)box(-7.22+j*.76,3.075,5.49,.755,.064,1.16,oak,'wood')
    for(let j=0;j<4;j++)for(const x of [-5.5,-2,1,5.5])
      box(x,3.105,-3.75+j*2.5,.18,.035,.18,0xffeaca,'round')
    group=phase(y,t+.065,t+.14)
    if(!floor){lounge();kitchen()}
    else{
      outline(-1.94,2.61,.9,2.8)
      box(-1.94,.08,2.61,.9,.36,2.8,0xa85f3e)
      box(-2.34,.33,2.61,.18,.56,2.8,0x914f33)
      for(let j=0;j<3;j++){
        box(-1.9,.44,1.7+j*.91,.78,.13,.88,0xc27b54)
        box(-2.14,.57,1.7+j*.91,.28,.43,.55,j===1?moss:linen,'soft')
      }
      box(-.5,.014,2.62,3.2,.02,3.45,0xe7d4b5,'stone')
      outline(-.68,2.68,.9,.9)
      box(-.68,.03,2.68,.46,.36,.46,walnut,'round')
      box(-.68,.39,2.68,.9,.07,.9,oak,'round')
      plant(-2.02,4.51,.86)
      for(let i=0;i<7;i++){
        box(-.46,.12+i*.39,-4.64,3.94,.05,.48,oak,'wood')
        for(let j=0;j<28;j++){
          if(random()<.24)continue
          box(-2.36+j*.14,.17+i*.39,-4.62,.14,.19+random()*.14,.26,[moss,linen,walnut,0xb4744b][j%4])
        }
      }
      outline(-.46,-4.64,3.94,.48)
      plant(1.42,-4.22,1.4)
      for(const x of [-2.45,-1.12,.21,1.54])box(x,0,-4.64,.06,2.93,.48,walnut,'wood')
      const guard:T.Vector3[]=[]
      for(let i=0;i<=48;i++){
        const pt=spiral(.25+.75*i/48,opening+.015,1.02)
        guard.push(pt)
        if(i%2===0)box(pt.x,.01,pt.z,.029,1.015,.029,metal,'round')
      }
      rail(guard,group.node)
      for(let i=0;i<=7;i++)box(stairX,0,stairZ-opening*i/7,.03,1.02,.03,metal,'round')
      box(stairX,1,stairZ-opening/2,.065,.064,opening,oak,'wood')
      {
        const w=14.6,x=0,z=6.82
        box(x,0,z,w,1.04,.035,0x93b8bf,'glass')
        box(x,1.04,z,w,.055,.064,metal)
        for(let j=0;j<=Math.ceil(w);j++)box(x-w/2+j*w/Math.ceil(w),0,z,.04,1.04,.04,metal)
      }
      for(const side of [-1,1]){
        box(side*7.3,0,5.96,.05,1.04,1.76,0x93b8bf,'glass')
        plant(side*6.7,5.58,.95)
      }
    }
    if(floor){
      bed(-5.27)
      outline(-3.15,2.7,.64,2.72)
      for(let i=0;i<4;i++){
        box(-3.15,0,1.68+i*.68,.64,2.62,.667,oak,'wood')
        box(-3.484,.92,1.68+i*.68,.04,.45,.026,brass)
      }
      plant(-6.44,-.93,1.3)
    }else bed(-5.55)
    if(floor)bed(5.55)
    else{
      outline(5.48,.85,2.18,.76)
      box(5.48,.74,.85,2.18,.09,.76,oak,'wood')
      for(const x of [4.54,6.42])box(x,0,.85,.065,.74,.72,metal)
      box(5.48,.83,.72,.04,.32,.04,metal)
      box(5.48,1.03,.72,.92,.52,.055,metal)
      plant(6.38,2.7)
      outline(5.42,1.92,.68,.68)
      box(5.42,0,1.92,.09,.49,.09,metal)
      box(5.42,.49,1.92,.68,.1,.68,moss)
      box(5.42,.58,2.23,.68,.64,.09,moss)
    }
    for(const x of [-5.55,5.55]){
      if(!floor&&x>0){
        outline(5.52,-4.34,2.46,.88)
        for(const u of [4.78,5.59]){
          box(u,0,-4.34,.79,.94,.85,linen)
          box(u,.17,-3.9,.61,.61,.04,metal,'soft')
          box(u,.225,-3.87,.49,.49,.045,0x789399,'soft')
          box(u,.81,-3.88,.24,.06,.04,metal)
        }
        box(5.52,.95,-4.34,2.46,.08,.9,oak,'wood')
        for(let i=0;i<3;i++)box(5.3,1.5+i*.44,-4.66,1.97,.06,.42,oak,'wood')
        box(6.48,0,-4.34,.55,.94,.85,moss)
        continue
      }
      outline(x,-4.18,2.24,1.02)
      box(x,0,-4.18,2.24,.59,1.02,marble,'stone')
      box(x,.59,-4.18,1.97,.02,.81,0xa4c2bc)
      const px=x+Math.sign(x)*.98, vz=floor&&x<0?-2.55:-1.57
      box(Math.sign(x)*6.86,1.16,vz,.05,1.13,1.48,0x9fb6b0)
      box(px,1.05,vz-.46,.04,.35,.04,brass)
      outline(px,vz,.6,1.86)
      box(px,0,vz,.6,.83,1.86,oak,'wood')
      box(px,.83,vz,.65,.12,1.88,marble)
      box(px,.95,vz,.51,.13,.68,linen,'round')
    }
  }
  function solid(shape:T.Shape,y:number,h:number,color:number,parent:T.Group){
    const geometry=new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false,curveSegments:64})
    geometry.rotateX(-Math.PI/2)
    const mesh=new T.Mesh(geometry,new T.MeshLambertMaterial({color}))
    mesh.position.set(stairX,y,stairZ)
    mesh.castShadow=mesh.receiveShadow=true
    parent.add(mesh)
  }
  function rail(points:T.Vector3[],parent:T.Group){
    const curve=new T.CatmullRomCurve3(points)
    const mesh=new T.Mesh(new T.TubeGeometry(curve,points.length*2,.038,10,false),new T.MeshLambertMaterial({color:oak}))
    mesh.castShadow=true
    parent.add(mesh)
  }
  group=phase(0,.12,.22)
  box(stairX,0,stairZ,.21,level+1.06,.21,metal,'round')
  const handrail:T.Vector3[]=[]
  for(let i=0;i<=count*4;i++){
    const u=i/(count*4)
    handrail.push(spiral(u,outer-.045,level*u+1.02))
  }
  rail(handrail,group.node)
  for(let i=0;i<count;i++){
    const u=i/count,top=level*(i+1)/count
    const a=Math.PI-turn*u,b=a-turn/count
    const wedge=new T.Shape()
    wedge.absarc(0,0,outer,a,b,true)
    wedge.absarc(0,0,.095,b,a,false)
    wedge.closePath()
    solid(wedge,top-.085,.085,i%2?0xb97e4d:0xc48b59,group.node)
    const mid=spiral(u+.5/count,outer/2)
    box(mid.x,top-.126,mid.z,outer,.046,.075,metal,'matte',a-Math.PI/count)
    for(const offset of [.2,.7]){
      const p=spiral(u+offset/count,outer-.045)
      box(p.x,top,p.z,.025,p.y+1.02-top,.025,metal,'round')
    }
    const edge=spiral(u,.74)
    box(edge.x,top-.053,edge.z,1.2,.019,.018,0xffd090,'lamp',a)
  }
  group=phase(2*level-.26,.345,.412)
  box(0,0,0,14.95,.31,12.19,marble)
  box(0,.31,0,14.52,.04,11.7,metal)
  box(0,.35,-.52,11.4,.34,8.9,oak,'wood')
  box(0,.69,-.52,11.84,.24,9.34,marble,'stone')
  for(let j=0;j<35;j++)box(-5.61+j*.33,.93,-.52,.322,.05,8.95,0x827f77,'stone')
  for(const upper of [0,1])for(const sign of [-1,1]){
    group=upper?phase(level,.288,.35):phase(0,.137,.195)
    doors.push(group.node)
    const w=6.4/6
    box(sign*w/2,.05,5.13,w,2.75,.035,0x9cc6c5,'glass')
    for(const x of [0,sign*w])box(x,0,5.13,.045,2.86,.095,metal)
    for(const y of [0,2.8])box(sign*w/2,y,5.13,w,.06,.095,metal)
    box(sign*.104,.86,5.21,.035,.82,.046,brass)
    for(const y of [.88,1.65])box(sign*.104,y,5.17,.035,.034,.1,brass)
  }
  group=phase(-.47,.048,.116)
  for(let i=0;i<3;i++){
    const h=.47*(3-i)/3,z=5.36+i*.52
    box(0,0,z,4.7,h,.52,marble,'stone')
    box(0,h-.06,z+.263,4.3,.026,.012,0xffcb80,'lamp')
  }
  const garden=phase(-.48,.36,.48)
  group=garden
  box(0,-.14,0,130,.14,130,0x768758,'stone')
  group=phase(-.48,.399,.48)
  for(let i=0;i<14;i++)box(0,0,7.05+i*.87,2.4,.026,.82,0xd4c6ad,'stone')
  for(const side of [-1,1]){
    for(let j=0;j<18;j++){
      const x=side*(2.8+random()*4.5),z=5.55+random()*1.15
      box(x,.01,z,.7+random()*.6,.35+random()*.7,.86,j%2?0x516832:0x798346,'leaf')
    }
    for(let j=0;j<14;j++){
      const x=j*2.5-16
      if(side===1&&Math.abs(x)<2)continue
      box(x,0,side*16,.28,4,.28,walnut,'round')
      box(x,1.2,side*16,4.2,3+random()*3,3.8,j%2?0x80905a:0x4f6c46,'leaf')
    }
    for(let j=0;j<15;j++){
      const x=side*(8.6+random()*6),z=j*2.35-15
      box(x,0,z,.29,4,.29,walnut,'round')
      for(let k=0;k<4;k++)box(x+random()*1.9-1,2+random()*2,z+random()*2,3.3,3+random()*3,3.5,[0x577046,0x829653,0x425e38][k%3],'leaf')
    }
  }
  // The pool terrace and approach garden are visible from the balcony.
  for(const side of [-1,1]){
    box(side*1.43,.014,11,.24,.18,8.5,marble,'stone')
    for(let j=0;j<7;j++){
      const z=7.48+j*1.2
      box(side*1.72,0,z,.12,.46,.12,metal)
      box(side*1.72,.46,z,.13,.11,.13,0xffd196,'lamp')
      box(side*1.72,.57,z,.15,.035,.15,metal)
    }
    box(side*5.16,0,14.98,7,.91,.82,0x4c643b,'leaf')
  }
  box(-4.86,0,11.36,5.71,.105,6.04,marble,'stone')
  box(-4.86,.105,11.36,5.25,.022,5.62,0x409b9d,'stone')
  for(let j=0;j<62;j++){
    box(-7.16+4.55*random(),.128,8.68+random()*5.28,.16+random()*.38,.006,.012,0x86c8c1)
  }
  for(let j=0;j<3;j++)box(-3.1-j*.28,.131,9.12,.26,.016,1.03,0x9bd2c4)
  box(5,.03,11.2,5.7,.08,5.9,oak,'wood')
  for(let j=0;j<3;j++){
    const x=3.46+j*1.5
    box(x,.12,11,.99,.2,2.42,walnut,'wood')
    box(x,.32,11,.91,.12,2.35,linen)
    box(x,.44,10.17,.82,.19,.47,moss,'soft')
  }
  for(let j=0;j<13;j++){
    box(-24+j*4,-2,29+random()*9,12,6+random()*6,11,0x92a88c,'leaf')
  }
  for(const phase of phases){
    for(const [surface,items] of phase.batches){
      const mesh=new T.InstancedMesh(shapes[surface],materials[surface],items.length)
      items.forEach(({matrix,color},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new T.Color(color))})
      mesh.castShadow=surface!=='glass'&&surface!=='lamp'
      mesh.receiveShadow=surface!=='lamp'
      phase.node.add(mesh)
    }
    phase.batches.clear()
  }
  const table=new T.Group();scene.add(table)
  function flat(map:T.Texture,w:number,d:number,y:number){
    const mesh=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map}))
    mesh.rotation.x=-Math.PI/2;mesh.position.y=y;table.add(mesh);return mesh
  }
  const desktop=texture(2048,1024,c=>{
    c.fillStyle='#845034';c.fillRect(0,0,2048,1024)
    for(let i=0;i<22000;i++){
      c.fillStyle=random()>.5?'#ffc58814':'#1b0b051a'
      c.fillRect(random()*2500-450,random()*1024,random()*550,random()*1.7)
    }
    for(let i=0;i<1024;i+=128){c.fillStyle='#30170988';c.fillRect(0,i,2048,2)}
    c.fillStyle='#1d2829';c.fillRect(1750,395,9,205)
    c.fillStyle='#d9a765';c.fillRect(1750,575,9,6)
    c.beginPath();c.moveTo(1750,395);c.lineTo(1754,379);c.lineTo(1759,395);c.fill()
    c.fillStyle='#e0d9c7';c.fillRect(623,366,31,307)
    for(let i=0;i<150;i++){c.fillStyle='#293535';c.fillRect(654-(i%5?7:16),370+i*2,i%5?7:16,1)}
  })
  desktop.wrapS=desktop.wrapT=T.RepeatWrapping;desktop.repeat.set(3,3)
  flat(desktop,180,120,-.505)
  const pages=marks.map((m,i)=>flat(blueprint(m,i),20,15,-.48+i*.002))
  const aim=new T.Vector3(),eye=new T.Vector3()
  // Monotone cubic interpolation stops the lens overshooting a landing or jamb.
  const keys=[
    // progress, eye x/y/z, target x/y/z
    [.43,5.6,5.5,19,0,3.2,0],
    [.51,0,1.27,13,0,2.35,4],
    [.57,0,1.17,7,0,1.56,2],
  ]
  // Time in hundredths of a scroll, X, Z, heading and pitch in degrees.
  // Keep pairs of keys on the same doorway axis through each wall.
  const walk=[
    [30,0,7,0,4.46],[32,0,5.1,0,-3],[33,0,4.15,-52,-9],
    [34.8,-3.47,4.14,-90,-5],[35.6,-4.61,4.14,-88,-5],
    [37,-5.49,4.24,-5,-12],[38,-5.39,4.12,35,-16],
    [39,-4.53,4.14,90,-6],[40,-3.46,4.14,86,-6],
    [42,-.14,3.55,-35,-14],[43,.43,2.13,-54,-12],
    [45,.54,.56,-28,-10],[46,.51,.01,-21,-11],
    [48,.62,2.67,48,-4],[49,1.59,4.14,90,-6],
    [50,3.62,4.14,90,-6],[50.8,4.57,4.14,82,-7],
    [52,5.62,3.75,-5,-13],[53,4.64,4.14,-66,-9],
    [53.8,3.61,4.14,-85,-6],[55,1.59,3.26,-12,9],
    [57,1.54,.55,0,14],

    [75.8,1.54,.55,-360,1],[77,1.47,-1.12,-425,-5],
    [78.6,1.25,-2.82,-488,-6],[80,-.68,-.41,-462,-6],
    [81,-2.09,.05,-450,-5],[82,-3.17,.05,-450,-7],
    [83.6,-4.66,.26,-511,-12],[85,-3.2,.05,-595,-8],
    [86,-2.11,.05,-630,-7],[87.5,.69,.48,-571,-6],
    [89,1.09,4.14,-624,-6],[90.5,3.59,4.14,-630,-7],
    [91.5,4.57,4.14,-641,-8],[93,5.52,4.19,-716,-12],
    [94.3,4.6,4.14,-782,-10],[95.2,3.61,4.14,-810,-7],
    [97,.22,4.23,-859,-7],[98,0,5.25,-900,-6],
    [99.1,0,6.15,-877,-21],[100,-.42,6.38,-909,-27]
  ]
  function sample(p:number,k:number,keys:number[][]){
    let i=0
    while(i<keys.length-2&&keys[i+1][0]<p)i++
    const a=keys[i],b=keys[i+1],duration=b[0]-a[0],u=clamp((p-a[0])/duration)
    function slope(j:number){
      if(!j||j===keys.length-1)return 0
      const l=keys[j-1],m=keys[j],r=keys[j+1]
      const v=(m[k]-l[k])/(m[0]-l[0]),w=(r[k]-m[k])/(r[0]-m[0])
      return v*w<=0?0:2*v*w/(v+w)
    }
    return T.MathUtils.lerp(a[k],b[k],u*u*(3-2*u))+duration*u*(1-u)*((1-u)*slope(i)-u*slope(i+1))
  }
  let width=0,height=0,last=-1
  function render(progress:number,w:number,h:number){
    const p=Math.min(1,progress*1.9), time=progress*100
    if(w<=0||h<=0)return
    if(width!==w||height!==h){
      width=w;height=h
      renderer.setPixelRatio(Math.min(1.6,devicePixelRatio,Math.sqrt(2500000/(w*h))))
      renderer.setSize(w,h,false)
    }
    const ratio=w/h,portrait=ratio<1.15
    camera.aspect=ratio
    camera.fov=52+18*ease(.49,.605,p)
    camera.updateProjectionMatrix()
    const settle=ease(.002,.132,p)
    const startHeight=portrait?Math.max(46,24/ratio):Math.max(25,50/ratio)
    const focus=T.MathUtils.lerp(portrait?0:10.35,0,settle)
    const focusZ=T.MathUtils.lerp(portrait?7.95:0,0,settle)
    table.visible=p<.465
    table.position.set(0,-1.4*ease(.355,.455,p),0)
    pages[1].position.x=portrait?0:20.7
    pages[1].position.z=portrait?15.9:0
    pages[1].visible=p<.39
    pages[1].position.y=-.478
    const orbit=ease(.055,.43,p)
    const dist=Math.max(20,20/ratio)
    const tilt=.09+1.36*orbit,angle=.055+.52*Math.sin(orbit*Math.PI)+.23*orbit
    const radius=T.MathUtils.lerp(startHeight,dist,settle)
    const lift=3.2*ease(.08,.39,p)
    aim.set(focus,lift,focusZ+radius*.045*(1-settle))
    eye.set(focus+Math.sin(angle)*Math.sin(tilt)*radius,lift+radius*Math.cos(tilt),aim.z+Math.cos(angle)*Math.sin(tilt)*radius)
    const blend=ease(.37,.465,p)
    eye.lerp(new T.Vector3(sample(p,1,keys),sample(p,2,keys),sample(p,3,keys)),blend)
    aim.lerp(new T.Vector3(sample(p,4,keys),sample(p,5,keys),sample(p,6,keys)),blend)
    if(time>=30){
      const x=sample(time,1,walk),z=sample(time,2,walk)
      const y=1.63+(time>=75.8?level:0)
      eye.set(x,time<32?1.17+.46*ease(30,32,time):y,z)
      const yaw=T.MathUtils.degToRad(sample(time,3,walk)),pitch=T.MathUtils.degToRad(sample(time,4,walk))
      aim.copy(eye).add(new T.Vector3(Math.sin(yaw),Math.tan(pitch),-Math.cos(yaw)))
    }
    if(time>=57&&time<=75.8){
      const u=ease(57,75.8,time)
      eye.copy(spiral(u,pathRadius,1.63+level*u))
      const heading=turn*u+.43*Math.sin(Math.PI*u)
      const pitch=T.MathUtils.degToRad(14-13*ease(.7,1,u))
      aim.copy(eye).add(new T.Vector3(Math.sin(heading),Math.tan(pitch),-Math.cos(heading)))
    }
    camera.position.copy(eye);camera.lookAt(aim)
    camera.rotateZ(.048*(1-settle))
    for(const {node,from,to} of phases){
      const a=from===to?1:ease(from,to,p)
      node.visible=a>.001;node.scale.y=Math.max(a,.001)
    }
    garden.node.scale.x=garden.node.scale.z=ease(.36,.399,p)
    doors.forEach((door,i)=>door.position.x=(i%2?1:-1)*1.05*(i<2?ease(.528,.595,p):ease(94.8,97.65,time)))
    lamps.forEach((l,i)=>l.intensity=4.25*ease(i<5?.18:.31,i<5?.245:.38,p))
    fog.near=Math.max(20,eye.length()+9)
    fog.far=fog.near+65
    renderer.shadowMap.needsUpdate=last<0||Math.min(last,p)<.6
    last=p
    renderer.render(scene,camera)
  }
  function dispose(){
    scene.traverse(obj=>{
      if(obj instanceof T.InstancedMesh)obj.dispose()
      if(obj instanceof T.Mesh){
        obj.geometry.dispose()
        obj.material.map?.dispose()
        obj.material.dispose()
      }
    })
    sun.shadow.dispose();renderer.dispose()
  }
  return {render,dispose}
}
