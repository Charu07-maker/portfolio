import { softwareView } from './softwareView'
import {batchTrim} from './batchTrim'
import {roomMotion,walkLighting} from './roomMotion'
import { drawingSurface, drawingContext } from './platform'
import { exterior, facade } from './exterior'
import { studio } from './studio'
import { interiors } from './interiors'
import { furnish, palette } from './living'
import { roomLight } from './roomLight'
import { print, daylight, surroundings, contactShadows, duvet, woven, cushionShape, joineryShape } from './finishes'
import * as T from 'three'

import {clamp,ease} from './progress'
import type {View} from './platform'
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
type Surface='counter'|'upholstery'|'lawn'|'water'|'bronze'|'tile'|'rug'|'matte'|'glass'|'lamp'|'wood'|'stone'|'leaf'|'round'|'soft'
type Batch={matrix:T.Matrix4,color:number}
type Phase={node:T.Group,from:number,to:number,batches:Map<Surface,Batch[]>,detailFrom:number,detailUntil:number}

function texture(w:number,h:number,draw:(c:CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D)=>void){
  const page=drawingSurface()
  page.width=w;page.height=h
  draw(drawingContext(page))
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

export function buildScene(canvas:HTMLCanvasElement|OffscreenCanvas,view:()=>View){
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(52,1,.025,220)
  const context=canvas.getContext('webgl2',{antialias:true,alpha:false}) as WebGL2RenderingContext|null
  const renderer=context?new T.WebGLRenderer({canvas,context,antialias:true,alpha:false}):null
  if(renderer){
    renderer.toneMapping=T.ACESFilmicToneMapping
    renderer.toneMappingExposure=1.09
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFShadowMap
    renderer.shadowMap.autoUpdate=false
  }
  const lighting=renderer?daylight(renderer,scene,camera):softwareView(canvas,scene,camera,view)
  let slowWalk=false,lightWalk=false
  let pending=0
  const refresh=()=>{
    clearTimeout(pending)
    pending=self.setTimeout(()=>{
      pending=0
      if(renderer)renderer.shadowMap.needsUpdate=!lightWalk
      outdoors.update(performance.now(),true,view().moving||lightWalk)
      bounce.update(ease(.31,.45,last))
      if(warmed&&last<.53)prepareMaps()
      if(width&&!view().moving&&view().visible&&last>.04){
        if(lightWalk&&renderer)travelLight.draw(renderer,camera)
        else lighting.draw(ease(.35,.46,last),false,!!waves)
      }
    },110)
  }
  const bounce=roomLight(refresh)
  const travelLight=walkLighting(scene,bounce.illuminate)
  const finishes=palette(bounce.illuminate,refresh,!!renderer)
  const assets=surroundings(scene,refresh,!!renderer)
  const contact=contactShadows()
  scene.background=new T.Color(0xf7e7cc)
  const fog=scene.fog=new T.Fog(0xffedd1,23,72)
  const light=new T.HemisphereLight(0xeef6ff,0xf7dbc6,1.14)
  scene.add(light)
  const sun=new T.DirectionalLight(0xffe2bc,4.7)
  sun.position.set(-4.5,5.8,16)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:.5,far:48})
  sun.shadow.camera.updateProjectionMatrix()
  const shadowSize=navigator.hardwareConcurrency>=8?2048:1536
  sun.shadow.mapSize.set(shadowSize,shadowSize);sun.shadow.radius=2.45;sun.shadow.normalBias=.009;sun.shadow.bias=-.00015
  scene.add(sun)
  const lamps:T.PointLight[]=[]
  for(const [x,z] of [[-2,2],[0,-3],[3,2],[-5.5,2],[5.5,2]]){
    const l=new T.PointLight(x===-2?0xffc486:0xffdcaa,7,7,1.65)
    l.position.set(x,2.43,z);lamps.push(l);scene.add(l)
  }
  let seed=712
  const random=()=> (seed=seed*16807%2147483647)/2147483647
  const fabric=woven()
  const wood=texture(1024,512,c=>{
    c.fillStyle='#f1e7db';c.fillRect(0,0,1024,512)
    for(let i=0;i<2800;i++){
      const y=random()*512,x=random()*1400-350
      c.strokeStyle=random()<.5?'#5b2b1630':'#fff9ec61'
      c.lineWidth=random()*1.6
      c.beginPath()
      for(let j=0;j<400;j+=5){
        const u=x+j
        c.lineTo(u,y+2.4*Math.sin(u*.024+y*.12)+4*Math.sin(u*.008+y*.08)+.6*random())
      }
      c.stroke()
    }
  })
  const rock=texture(512,512,c=>{
    c.fillStyle='#e9e2db';c.fillRect(0,0,512,512)
    for(let i=0;i<25000;i++){
      c.fillStyle=random()<.5?'#46393118':'#fff8ea44'
      c.fillRect(random()*512,random()*512,random()*6,random()*4)
    }
  })
  const oakFloor=assets.scan('oak_wood_planks',.78)
  const materials={
    counter:assets.scan('marble_01',.58),
    matte:new T.MeshStandardMaterial({roughness:.84}),
    wood:new T.MeshStandardMaterial({map:wood,bumpMap:wood,bumpScale:.0025,roughness:.43}),
    stone:new T.MeshStandardMaterial({map:rock,bumpMap:rock,bumpScale:.005,roughness:.65}),
    tile:new T.MeshStandardMaterial({roughness:.79}),
    upholstery:new T.MeshPhysicalMaterial({map:fabric,bumpMap:fabric,bumpScale:.011,roughness:.88,sheen:.47,sheenColor:0xe6dfd3,sheenRoughness:.73}),
    rug:new T.MeshStandardMaterial({map:fabric,bumpMap:fabric,bumpScale:.022,roughness:1}),
    bronze:new T.MeshStandardMaterial({metalness:.87,roughness:.32,envMapIntensity:1.46}),
    lawn:new T.MeshStandardMaterial({roughness:.98}),
    water:new T.MeshStandardMaterial({roughness:.13,metalness:.36,bumpMap:rock,bumpScale:.048}),
    glass:new T.MeshPhysicalMaterial({transparent:true,opacity:.135,depthWrite:false,roughness:.062,metalness:0,ior:1.52,clearcoat:.52,clearcoatRoughness:.04,envMapIntensity:1.72}),
    lamp:new T.MeshBasicMaterial({toneMapped:false}),leaf:new T.MeshLambertMaterial(),
    round:new T.MeshStandardMaterial({roughness:.43}),
    soft:new T.MeshStandardMaterial({roughness:.64})
  }
  const decor=interiors(finishes,bounce.illuminate,materials.counter)
  // Keep views through the doors clear at normal incidence. Reflections
  // strengthen as the camera moves parallel to a pane (Schlick falloff).
  materials.glass.userData.glazing=true
  materials.glass.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float edgeGlass=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),5.);
      diffuseColor.a=mix(diffuseColor.a,.86,edgeGlass);
      outgoingLight+=reflectedLight.indirectSpecular*(1.-diffuseColor.a)*2.4;
      #include <opaque_fragment>
    `)
  }
  for(const mat of [oakFloor,materials.wood,materials.stone,materials.matte,materials.rug,materials.upholstery,materials.round,materials.counter,materials.bronze,materials.soft])bounce.illuminate(mat)
  // Give instanced joinery a fixed grain size in metres. Mirrored and
  // rotated parts retain their local grain direction as the house rises.
  for(const [mat,scale] of [[materials.wood,1.65],[materials.stone,1.8],[materials.upholstery,.58],
    [materials.rug,.64],[materials.counter,2.3],[materials.tile,1.85],[materials.matte,1.42]] as const){
    const compile=mat.onBeforeCompile
    mat.customProgramCacheKey=()=> 'grain-'+scale
    mat.onBeforeCompile=(shader,gl)=>{
      compile.call(mat,shader,gl)
      shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        #ifdef USE_INSTANCING
          vec3 extent=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
          vec3 axis=abs(normal);
          vec2 span=axis.y>.7?extent.xz:(axis.x>.7?extent.zy:extent.xy);
          vec2 surfaceUV=uv*span/${scale}+fract(instanceMatrix[3].xz*.47);
          #ifdef USE_MAP
            vMapUv=surfaceUV;
          #endif
          #ifdef USE_BUMPMAP
            vBumpMapUv=surfaceUV;
          #endif
          #ifdef USE_NORMALMAP
            vNormalMapUv=surfaceUV;
          #endif
          #ifdef USE_ROUGHNESSMAP
            vRoughnessMapUv=surfaceUV;
          #endif
        #endif
      `)
    }
  }
  assets.surface(materials.lawn,'lawn-Diffuse.jpg',37)
  assets.surface(materials.lawn,'lawn-nor_gl.jpg',37,true)
  assets.surface(materials.tile,'concrete_floor_02-Diffuse.jpg',1)
  assets.surface(materials.tile,'concrete_floor_02-nor_gl.jpg',1,true)
  assets.surface(materials.tile,'concrete_floor_02-Rough.jpg',1)
  assets.surface(materials.matte,'painted_plaster_wall-Rough.jpg',2)
  assets.surface(materials.lawn,'lawn-Rough.jpg',37)
  assets.surface(materials.matte,'painted_plaster_wall-nor_gl.jpg',2,true)
  for(const map of [wood,rock]){
    map.wrapS=map.wrapT=T.RepeatWrapping
    map.anisotropy=4
  }
  const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(.5,20,14)
  const shapes={counter:joineryShape(),matte:cube,wood:joineryShape(),glass:cube,stone:cube,lamp:cube,
    bronze:cube,lawn:cube,tile:cube,water:cube,rug:cube,upholstery:cushionShape(),
    leaf:new T.SphereGeometry(.5,9,6),round:new T.CylinderGeometry(.5,.5,1,32),soft:ball}
  const phases:Phase[]=[]
  const construction=new Map<T.Group,T.Group>()
  function constructionGroup(node:T.Group){
    let preview=construction.get(node)
    if(!preview){
      preview=new T.Group()
      preview.position.copy(node.position)
      preview.visible=false
      construction.set(node,preview)
      scene.add(preview)
    }
    return preview
  }
  function phase(y:number,from:number,to:number,detailFrom=27,detailUntil=100):Phase{
    const node=new T.Group()
    node.position.y=y;scene.add(node)
    const entry={node,from,to,detailFrom,detailUntil,batches:new Map<Surface,Batch[]>()}
    phases.push(entry);return entry
  }
  const marks:Mark[][]=[[],[]]
  let floor=0,group=phase(-.46,0,0)
  function box(x:number,y:number,z:number,w:number,h:number,d:number,color:number,surface:Surface='matte',angle=0,roll=0){
    if(w>.075&&h>.06&&d>.075&&Math.abs(x)<7.2&&Math.abs(z)<5.2&&surface!=='glass'&&surface!=='leaf'){
      bounce.boxes.push([x,y+group.node.position.y,z,w,h,d,color])
    }
    if(surface==='matte'&&(color===metal||color===brass))surface='bronze'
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
    contact(group.node,x,z,w+.48,d+.48)
    box(x,0,z,w,clear,d,plaster)
    if(!floor&&x===-4.1&&d>5)return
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
    contact(group.node,x,z,size*.8,size*.8)
    box(x,0,z,.42*size,.46*size,.42*size,0xb6815f,'round')
    box(x,.45*size,z,.39*size,.03*size,.39*size,walnut,'round')
    for(let i=0;i<24;i++){
      const a=i*2.4,r=(.1+random()*.22)*size
      box(x+Math.cos(a)*r,.34*size,z-Math.sin(a)*r,.21*size,(.55+random()*.68)*size,.034*size,
        [0x3e6338,0x657d43,0x294e3e][i%3],'leaf',a,-.3-r)
    }
  }
  // Preserve each pot's footprint without drawing the scanned leaves in motion.
  const pots:{scan:T.Group,standIn:T.Group}[]=[]
  function potted(locations:[number,number,number,number,number,number,number][]){
    const scan=new T.Group(),standIn=new T.Group()
    group.node.add(scan,standIn)
    pots.push({scan,standIn})
    const leaves=new T.InstancedMesh(new T.SphereGeometry(1,6,4),new T.MeshLambertMaterial(),locations.length*16)
    const pot=new T.InstancedMesh(new T.CylinderGeometry(.5,.38,1,12),new T.MeshLambertMaterial({color:0xb99174}),locations.length)
    const obj=new T.Object3D()
    locations.forEach(([x,y,z,w,h,d,angle],i)=>{
      pot.setMatrixAt(i,new T.Matrix4().makeScale(w*.58,h*.32,d*.58).setPosition(x,y+h*.16,z))
      for(let j=0;j<16;j++){
        const a=angle+j*2.4,r=.29-j*.014
        obj.position.set(x+w*r*Math.sin(a),y+h*(.42+j*.021),z+d*r*Math.cos(a))
        obj.rotation.set(.98-j*.055,a,0,'YXZ')
        obj.scale.set(w*.082,h*.24,d*.045)
        obj.updateMatrix()
        leaves.setMatrixAt(i*16+j,obj.matrix)
        leaves.setColorAt(i*16+j,new T.Color([0x395338,0x637a45,0x354b32][j%3]))
      }
    })
    standIn.add(pot,leaves)
    void assets.place(scan,'/tour/materials/potted_plant_02/model.gltf',locations,()=>{
      standIn.visible=view().moving
      scan.visible=!standIn.visible
    })
  }
  function bed(x:number){
    const primary=floor===1&&x<0
    const dz=primary?0:-1.42
    const head=primary?4.02:.4,sign=primary?-1:1
    const fabric=primary?moss:floor?0xa15d42:0x587485
    decor.attach(group.node).bedroom(x,head,sign,primary?1:floor?2:0)
    bounce.boxes.push([x,group.node.position.y,head,2,1.11,.09,walnut])
    box(x,1.35,head-sign*.04,1.55,.94,.06,walnut)
    box(x,1.4,head,1.45,.84,.04,linen)
    print(group.node,primary?4:floor?2:3,x,1.82,head+sign*.026,1.28,.71,primary?Math.PI:0)
    duvet(group.node,x,head,sign,fabric,finishes.linen)
    contact(group.node,x,2.92+dz,2.75,2.96,.038)
    outline(x,2.92+dz,1.88,2.2)
    bounce.boxes.push([x,group.node.position.y,2.92+dz,1.88,.3,2.2,oak])
    box(x,.3,2.92+dz,1.82,.334,2.15,linen,'upholstery')
    for(const side of [-1,1]){
      outline(x+side*.44,head+sign*.39,.77,.42)
      box(x+side*.44,.635,head+sign*.29,.85,.32,.49,plaster,'upholstery',side*.065)
      box(x+side*.38,.668,head+sign*.58,.66,.35,.26,linen,'upholstery',-side*.1,.055*side)
    }
  }
  let livingLamp:T.PointLight|undefined
  function lounge(){
    const {emitters,practical}=furnish(group.node,bounce.illuminate,finishes)
    // A changing light count invalidates every lit shader on the room boundary.
    livingLamp=practical
    scene.add(practical)
    decor.lights.push(...emitters)
    outline(-3.24,1.65,.97,3.12)
    contact(group.node,-3.24,1.65,1.83,4.05,.036)
    contact(group.node,-1.6,1.64,1.68,1.68,.036)
    const furniture=group
    // The sofa and prints are visible from the doorway. Show them before
    // the heavier textiles and plants come into close view.
    const seating=phase(0,furniture.from,furniture.to,25.8)
    const sofa=phase(0,furniture.from,furniture.to,seating.detailFrom)
    const rug=new T.Mesh(cube,new T.MeshLambertMaterial({color:0xe9dbc3}))
    rug.scale.set(3.9,.023,3.45)
    rug.position.set(-1.7,.020,1.67)
    constructionGroup(furniture.node).add(rug)
    group=sofa
    box(-3.24,.08,1.65,1.05,.36,3.12,0x85856e,'upholstery')
    box(-3.65,.25,1.65,.22,.65,3.1,0x85856e,'upholstery')
    group=furniture
    void assets.place(seating.node,'/tour/materials/sofa_02/model.gltf',
      [[-3.28,.033,1.65,3.04,1.02,1.07,Math.PI/2]],()=>sofa.node.removeFromParent())
    for(let j=0;j<3;j++)outline(-3.18,.68+j*.98,.8,.96)
    outline(-1.6,1.64,.78,1.47)
    group=phase(0,furniture.from,furniture.to,furniture.detailFrom,furniture.detailUntil)
    const temporaryTable=group.node
    box(-1.6,.036,1.64,.54,.36,.96,walnut,'wood')
    box(-1.6,.396,1.64,.78,.056,1.47,marble,'counter')
    group=furniture
    void assets.place(group.node,'/tour/materials/modern_coffee_table_01/model.gltf',
      [[-1.6,.038,1.64,.78,.414,1.47,0]],()=>temporaryTable.removeFromParent())
    group=phase(0,furniture.from,furniture.to,furniture.detailFrom,furniture.detailUntil)
    const temporaryVase=group.node
    box(-1.7,.452,1.35,.15,.29,.15,linen,'round')
    group=furniture
    void assets.place(group.node,'/tour/materials/ceramic_vase_01/model.gltf',
      [[-1.7,.453,1.35,.17,.31,.17,.5]],()=>temporaryVase.removeFromParent())
    for(let i=0;i<11;i++){
      const a=i*2.4
      box(-1.7+.055*Math.cos(a),.71,1.35-.055*Math.sin(a),.006,.31,.006,moss,'round',a,-.31)
      box(-1.7+.118*Math.cos(a),.95,1.35-.118*Math.sin(a),.042,.15,.014,moss,'leaf',a,-.56)
    }
    box(-1.5,.453,1.91,.32,.022,.235,walnut,'wood',.18)
    box(-1.5,.478,1.91,.30,.025,.215,linen,'matte',.18)
    box(-1.5,.505,1.91,.272,.024,.21,moss,'matte',-.12)
    potted([[-3.48,.012,-.78,.86,1.37,.85,1.2],[-3.27,.96,-4.49,.43,.51,.4,-.5]])
    for(let i=0;i<3;i++){
      print(seating.node,i,-3.932,1.837,.52+i*1.06,.65,.90,Math.PI/2)
    }

  }
  function kitchen(){
    contact(group.node,-1,-1.66,4.62,1.81)
    contact(group.node,-.85,-4.53,6.1,1.38)
    for(let i=0;i<7;i++){
      const x=-2.83+i*.072
      box(x,.955,-4.54,.065,.21+(i%3)*.055,.27,[moss,linen,walnut][i%3])
    }
    for(let i=0;i<3;i++){
      box(.69+i*.29,.955,-4.62,.207,.23+i*.044,.207,linen,'round')
      box(.69+i*.29,1.185+i*.044,-4.62,.22,.032,.22,oak,'round')
    }
    outline(-.85,-4.53,5.4,.68)
    decor.attach(group.node).kitchen()
    // Retain the cabinet silhouettes behind the island during the approach.
    for(const [y,h,color] of [[.45,.9,oak],[2.295,1.23,walnut]]){
      const cupboard=new T.Mesh(cube,new T.MeshLambertMaterial({color}))
      cupboard.scale.set(5.4,h,y<1?.68:.39)
      cupboard.position.set(-.85,y,y<1?-4.53:-4.69)
      constructionGroup(group.node).add(cupboard)
    }
    bounce.boxes.push([-.85,0,-4.53,5.4,.9,.68,oak],[-.85,1.68,-4.69,5.4,1.23,.39,walnut])
    box(-.85,.89,-4.51,5.45,.065,.74,0xffffff,'counter')
    box(-.85,.95,-4.87,5.45,.74,.07,0xffffff,'counter')
    box(-1.15,.958,-4.48,.8,.014,.4,metal)
    box(-1.15,.976,-4.48,.73,.005,.35,0x393d3e,'bronze')
    outline(-1,-1.66,3.7,1.1)
    box(-1,0,-1.66,3.42,.93,.89,walnut,'wood')
    for(let j=0;j<43;j++)box(-2.68+j*.08,.04,-1.2,.042,.87,.05,oak,'wood')
    box(-1.8,1.017,-1.78,.85,.016,.5,metal)
    for(const x of [-2.01,-1.59])for(const z of [-1.89,-1.67]){
      box(x,1.033,z,.196,.004,.196,0x636866,'round')
      box(x,1.037,z,.183,.002,.183,0x1e1d1a,'round')
    }
    for(let j=0;j<3;j++){
      const x=-2.13+j*1.1
      outline(x,-.69,.45,.45)
      contact(group.node,x,-.69,.76,.76)
      box(x,0,-.69,.33,.045,.33,metal,'round')
      box(x,.04,-.69,.07,.61,.07,metal,'round')
      box(x,.65,-.69,.45,.08,.45,oak,'round')
      box(x,.25,-.56,.36,.025,.024,brass)
      for(const dx of [-.17,.17])box(x+dx,.25,-.63,.022,.42,.022,metal,'round')
    }
  }
  const doors:T.Group[]=[]
  const elevations=new Set<T.Group>()
  for(floor=0;floor<2;floor++){
    const y=floor*level,t=floor?.225:.045
    group=phase(y-(floor?.26:.46),t,t+.045,25.5)
    const depth=floor?.26:.46
    // Leave a clear opening over the full run of stairs.
    function slab(x:number,z:number,w:number,d:number){
      box(x,0,z,w,depth,d,marble)
      const boards=new T.PlaneGeometry(w,d).rotateX(-Math.PI/2)
      const uv=boards.getAttribute('uv'),xyz=boards.getAttribute('position')
      for(let i=0;i<uv.count;i++)uv.setXY(i,(xyz.getX(i)+x)/2.8,(xyz.getZ(i)+z)/2.8)
      const finish=new T.Mesh(boards,oakFloor)
      finish.receiveShadow=true
      finish.position.set(x,depth+.008,z)
      group.node.add(finish)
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
    group=phase(y,t+.028,t+.114,33.5)
    elevations.add(group.node)
    for(const side of [-1,1]){
      // A real opening in the side elevation with a sill and curtain track.
      wall(side*7,-1.98,.2,6.24)
      wall(side*7,4.44,.2,1.32)
      outline(side*7,2.46,.14,2.64,'glass')
      box(side*7,0,2.46,.2,.62,2.64,plaster)
      box(side*7,2.77,2.46,.2,.37,2.64,plaster)
      decor.attach(group.node).windowFinish(side,floor?(side<0?1:2):0)
      for(const z of [1.15,2.46,3.77])box(side*7,.62,z,.15,2.15,.06,metal)
      for(const y of [.62,2.71])box(side*7,y,2.46,.19,.06,2.64,metal)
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
    facade(group.node,finishes,floor,!!renderer)
    // Maintain the existing seed for plants and the drafting table.
    for(let i=0;i<110;i++)random()
    for(const sx of [-6.26,-3.89]){
      box(sx,1.31,5.24,.135,.54,.14,metal)
      for(const sy of [1.31,1.81])box(sx,sy,5.24,.139,.037,.145,brass)
    }
    box(0,3.11,6.09,14.89,.055,.065,walnut,'wood')
    const fins=decor.attach(group.node)
    const screen=new T.InstancedMesh(cube,new T.MeshLambertMaterial({color:walnut}),11)
    for(let j=0;j<11;j++){
      const x=3.39+j*.17
      fins.slab(x,clear/2,5.2,.075,clear,.24,finishes.walnut)
      screen.setMatrixAt(j,new T.Matrix4().makeScale(.075,clear,.24).setPosition(x,clear/2,5.2))
    }
    constructionGroup(group.node).add(screen)
    for(let j=0;j<14;j++)box(-6.5+j,3.06,5.55,.11,.06,.11,0xffdea6,'lamp')
    for(let j=0;j<20;j++)box(-7.22+j*.76,3.075,5.49,.755,.064,1.16,oak,'wood')
    for(let j=0;j<4;j++)for(const x of [-5.5,-2,1,5.5])
      box(x,3.105,-3.75+j*2.5,.18,.035,.18,0xffeaca,'round')
    // Keep the same construction timings. The last two arguments scope
    // furnishing detail to the portion of the route that can see this room.
    group=floor?phase(y,t+.065,t+.14,67,98):phase(y,t+.065,t+.14,26.8,57)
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
      constructionGroup(group.node).add(new T.Mesh(
        new T.TubeGeometry(new T.CatmullRomCurve3(guard),40,.038,5,false),
        new T.MeshLambertMaterial({color:walnut})))
      const landing=decor.attach(group.node)
      for(let j=0;j<guard.length;j+=2){
        const p=guard[j]
        landing.cylinder(p.x,.034,p.z,.03,.052,finishes.brass)
      }
      const rim=new T.TorusGeometry(opening,.018,10,96,Math.PI*1.5)
      const band=new T.Mesh(rim,finishes.brass)
      band.position.set(stairX,-.04,stairZ)
      band.rotation.set(-Math.PI/2,0,Math.PI/2)
      group.node.add(band)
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
      group=phase(y,t+.065,t+.14,77.5,87)
      bed(-5.27)
      outline(-3.15,2.7,.64,2.72)
      for(let i=0;i<4;i++){
        box(-3.15,0,1.68+i*.68,.64,2.62,.667,oak,'wood')
        box(-3.484,.92,1.68+i*.68,.04,.45,.026,brass)
      }
      plant(-6.44,-.93,1.3)
    }else{
      group=phase(y,t+.065,t+.14,32.9,40.6)
      bed(-5.55)
    }
    if(floor){
      group=phase(y,t+.065,t+.14,88,97)
      bed(5.55)
    }
    else{
      group=phase(y,t+.065,t+.14,47,55)
      outline(5.48,.85,2.18,.76)
      decor.attach(group.node).study()
      for(const x of [4.54,6.42])box(x,0,.85,.065,.74,.72,metal)
      potted([[6.38,.008,2.7,.76,1.24,.78,1.9]])
      contact(group.node,6.38,2.7,.61,.61)
      // Keep the downstream seeded objects in the same positions as the old 24 leaves.
      for(let j=0;j<48;j++)random()
      outline(5.42,1.92,.68,.68)
      contact(group.node,5.42,1.92,1.36,1.36)
      void assets.place(group.node,'/interior-assets/armchair/model.glb',[[5.42,.013,1.92,.72,.94,.78,Math.PI-.22]])
    }
    group=phase(y,t+.065,t+.14,Infinity)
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
    const simple=new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false,curveSegments:6})
    const tread=new T.Mesh(simple.rotateX(-Math.PI/2),new T.MeshLambertMaterial({color}))
    tread.position.set(stairX,y,stairZ)
    constructionGroup(parent).add(tread)
    const step=h===.085
    const geometry=new T.ExtrudeGeometry(shape,{depth:step?h-.008:h,bevelEnabled:step,
      bevelSize:.003,bevelThickness:.004,bevelSegments:3,curveSegments:64})
    geometry.rotateX(-Math.PI/2)
    const finish=step?finishes.walnut:new T.MeshLambertMaterial({color})
    const mesh=new T.Mesh(geometry,finish)
    mesh.position.set(stairX,y+(step?.004:0),stairZ)
    mesh.castShadow=mesh.receiveShadow=true
    parent.add(mesh)
  }
  function rail(points:T.Vector3[],parent:T.Group){
    const curve=new T.CatmullRomCurve3(points)
    const mesh=new T.Mesh(new T.TubeGeometry(curve,points.length*2,.038,10,false),finishes.walnut)
    mesh.castShadow=true
    parent.add(mesh)
  }
  group=phase(0,.12,.22,Infinity)
  box(stairX,0,stairZ,.21,level+1.06,.21,metal,'round')
  const handrail:T.Vector3[]=[]
  for(let i=0;i<=count*4;i++){
    const u=i/(count*4)
    handrail.push(spiral(u,outer-.045,level*u+1.02))
  }
  rail(handrail,group.node)
  constructionGroup(group.node).add(new T.Mesh(
    new T.TubeGeometry(new T.CatmullRomCurve3(handrail),64,.038,5,false),
    new T.MeshLambertMaterial({color:walnut})))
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
    const collar=decor.attach(group.node)
    collar.cylinder(stairX,top-.035,stairZ,.12,.07,finishes.brass)
    const pin=spiral(u+.2/count,outer-.045)
    collar.cylinder(pin.x,top+.025,pin.z,.026,.05,finishes.brass)
    const nosing=spiral(u+.003,.759)
    collar.slab(nosing.x,top+.0005,nosing.z,1.19,.002,.012,finishes.brass,.001).rotation.y=a-turn*.003
    const edge=spiral(u,.74)
    box(edge.x,top-.053,edge.z,1.2,.019,.018,0xffd090,'lamp',a)
  }
  group=phase(2*level-.26,.345,.412)
  box(0,0,0,14.95,.31,12.19,marble)
  box(0,.055,6.104,14.95,.045,.033,metal)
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
  box(0,-.14,0,130,.14,130,0xe5e8d4,'lawn')
  group=phase(-.48,.399,.48)
  const landscape=assets.landscape(group.node)
  const outdoors=exterior(group.node,finishes,contact,!!renderer)
  // The pool terrace and approach garden are visible from the balcony.
  for(const side of [-1,1]){
    // Enclose the garden, leaving the front walk open to the slatted gate.
    const spans=side<0?[[-16.65,-1.35]]:[[1.35,3.64],[7.24,16.65]]
    for(const [left,right] of spans){
      box((left+right)/2,0,17.5,right-left,1.88,.29,0xbdae94,'stone')
      box((left+right)/2,1.88,17.5,right-left,.09,.37,walnut,'wood')
    }
    box(side*9.28,0,0,.25,1.65,35,0xbcae94,'stone')
    box(side*9.28,1.65,0,.33,.065,35,walnut,'wood')
    box(side*1.46,0,17.44,.38,2.25,.44,0xa18c77,'stone')
    box(side*1.46,1.39,17.19,.15,.43,.09,metal)
    box(side*1.46,1.43,17.14,.085,.34,.012,0xffdfac,'lamp')
    for(let j=0;j<12;j++)box(side*(.065+.105*j),.065,17.39,.09,1.91,.08,oak,'wood')
    for(const y of [.18,1.82])box(side*.645,y,17.46,1.27,.09,.07,metal)
    box(side*1.43,.014,11,.24,.18,8.5,marble,'stone')
    for(let j=0;j<7;j++){
      const z=7.48+j*1.2
      box(side*1.72,0,z,.12,.46,.12,metal)
      box(side*1.72,.46,z,.13,.11,.13,0xffd196,'lamp')
      box(side*1.72,.57,z,.15,.035,.15,metal)
    }

  }
  // Separate vehicle access beside the deck, with a continuous route to the street.
  const bay=5.44
  for(const side of [-1,1]){
    box(bay+side*1.53,.044,12.66,.046,.004,5.65,linen)
    box(bay+side*1.89,0,17.5,.18,2.04,.42,walnut,'wood')
    box(bay+side*1.89,1.91,17.277,.15,.044,.036,0xffdfae,'lamp')
    box(bay+side*.71,.043,10.99,.56,.105,.167,0x6c6864,'stone')
  }
  box(bay,.044,9.84,3.1,.004,.045,linen)
  box(bay,.044,16.44,3.58,.01,.106,metal)
  contact(group.node,bay,12.66,3.19,5.84,.052)
  for(const x of [-.59,.59])for(const z of [-1.14,1.22])
    contact(group.node,bay+x,12.66+z,.73,.92,.053)
  box(2.84,.03,11.2,1.44,.08,5.9,oak,'wood')
  box(2.84,.11,11,.99,.2,2.42,walnut,'wood')
  box(2.84,.31,11,.91,.12,2.35,linen)
  box(2.84,.43,10.17,.82,.19,.47,moss,'soft')
  // At drafting-table distance, combine solid finishes into one instanced
  // draw per phase. Keep the original transforms, colours and build timing.
  const modelFinish=new T.MeshLambertMaterial()
  const glazing=new T.MeshBasicMaterial({transparent:true,opacity:.19,depthWrite:false})
  const spindle=new T.CylinderGeometry(.5,.5,1,8)
  const cushion=new T.SphereGeometry(.5,8,6)
  for(const phase of phases){
    if(phase.from<garden.from){
      const preview=constructionGroup(phase.node)
      const blocks:Batch[]=[],rounds:Batch[]=[],curves:Batch[]=[]
      for(const [surface,items] of phase.batches){
        if(surface==='glass')continue
        const batch=surface==='round'?rounds:surface==='soft'||surface==='leaf'?curves:blocks
        batch.push(...items)
      }
      function instances(items:Batch[],shape:T.BufferGeometry,material:T.Material){
        if(!items.length)return
        const mesh=new T.InstancedMesh(shape,material,items.length)
        items.forEach(({matrix,color},i)=>{
          mesh.setMatrixAt(i,matrix)
          mesh.setColorAt(i,new T.Color(color))
        })
        mesh.computeBoundingSphere()
        preview.add(mesh)
      }
      instances(blocks,cube,modelFinish)
      instances(rounds,spindle,modelFinish)
      instances(curves,cushion,modelFinish)
      instances(phase.batches.get('glass')??[],cube,glazing)
    }
    for(const [surface,items] of phase.batches){
      const mesh=new T.InstancedMesh(shapes[surface],materials[surface],items.length)
      items.forEach(({matrix,color},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new T.Color(color))})
      mesh.castShadow=surface!=='glass'&&surface!=='lamp'
      mesh.receiveShadow=surface!=='lamp'
      phase.node.add(mesh)
    }
    phase.batches.clear()
    if(renderer)batchTrim(phase.node,decor.lights)
  }
  const motionDetail=roomMotion([...construction.keys()])
  lighting.select(decor.lights)
  if(renderer)bounce.bake()
  const table=new T.Group();scene.add(table)
  function flat(map:T.Texture,w:number,d:number,y:number){
    const mesh=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map,toneMapped:false}))
    mesh.rotation.x=-Math.PI/2;mesh.position.y=y;table.add(mesh);return mesh
  }
  const desktop=texture(2048,1024,c=>{
    c.fillStyle='#845034';c.fillRect(0,0,2048,1024)
    for(let i=0;i<22000;i++){
      c.fillStyle=random()>.5?'#ffc58814':'#1b0b051a'
      c.fillRect(random()*2500-450,random()*1024,random()*550,random()*1.7)
    }
    for(let i=0;i<1024;i+=128){c.fillStyle='#30170988';c.fillRect(0,i,2048,2)}
  })
  desktop.wrapS=desktop.wrapT=T.RepeatWrapping;desktop.repeat.set(3,3)
  flat(desktop,180,120,-.505)
  const arrange=studio(table,contact)
  const pages=marks.map((m,i)=>flat(blueprint(m,i),20,15,-.48+i*.002))
  const aim=new T.Vector3(),eye=new T.Vector3()
  // Monotone cubic interpolation stops the lens overshooting a landing or jamb.
  const keys=[
    // progress, eye x/y/z, target x/y/z
    [.43,5.6,5.5,19,0,3.2,0],
    [.51,0,1.63,13,0,2.35,4],
    [.57,0,1.63,7,0,1.63,2],
  ]
  // Time in hundredths of a scroll, X, Z, heading and pitch in degrees.
  // Keep pairs of keys on the same doorway axis through each wall.
  const walk=[
    [30,0,7,0,0],[32,0,5.1,0,-3],[33,0,4.15,-22,-6],
    [33.9,-1.45,4.14,-68,-6],
    [34.8,-3.47,4.14,-90,-5],[35.6,-4.61,4.14,-88,-5],
    [37,-5.49,4.24,-5,-12],[38,-5.39,4.12,35,-16],
    [39,-4.53,4.14,90,-6],[40,-3.46,4.14,86,-6],
    [42,-.14,3.55,-41,-13],[43,.43,2.13,-54,-12],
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
  // Share the depth spline across the exterior and walk so forward speed
  // doesn't fall to zero when the camera switches to heading and pitch.
  const approachDepth=[
    ...keys.slice(0,-1).map(key=>[key[0]/.019,key[3]]),
    ...walk.slice(0,4).map(key=>[key[0],key[2]]),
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
  let width=0,height=0,last=-1,waves=0
  let warmTimer=0,warmed=false
  const uploaded=new WeakMap<T.Texture,number>()
  let uploadTimer=0
  function prepareMaps(){
    if(!renderer||typeof document!=='undefined'||!view().visible||view().moving||lightWalk)return
    // Imported furniture can arrive after the initial shader warmup.
    travelLight.warm(renderer,camera,[...construction.keys()])
    const queue=new Set<T.Texture>()
    for(const node of construction.keys())node.traverse(obj=>{
      if(!(obj instanceof T.Mesh))return
      const map=obj.material.map
      if(map instanceof T.Texture&&map.image&&uploaded.get(map)!==map.version)queue.add(map)
    })
    const maps=queue.values()
    function upload(){
      uploadTimer=0
      if(!view().visible||view().moving||lightWalk)return
      const next=maps.next()
      if(next.done)return
      const map=next.value
      renderer.initTexture(map)
      uploaded.set(map,map.version)
      uploadTimer=self.setTimeout(upload,24)
    }
    clearTimeout(uploadTimer)
    uploadTimer=self.setTimeout(upload,24)
  }
  const gl=context
  let waveFence:WebGLSync|null=null
  function ripple(){
    if(!gl||!('ripple' in lighting)||!view().visible||view().reduced||view().moving||pending||!width)return
    // A decorative water frame must never queue behind another GPU frame.
    if(waveFence){
      if(gl.clientWaitSync(waveFence,0,0)===gl.TIMEOUT_EXPIRED)return
      gl.deleteSync(waveFence)
    }
    outdoors.update(performance.now(),false)
    lighting.ripple(outdoors.ripples)
    waveFence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  }
  function render(progress:number,w:number,h:number){
    const p=Math.min(1,progress*1.9), time=progress*100
    if(w<=0||h<=0)return
    if(width!==w||height!==h){
      last=-1
      width=w;height=h
      renderer?.setPixelRatio(Math.min(1.75,view().ratio,Math.sqrt(2100000/(w*h))))
      renderer?.setSize(w,h,false)
    }
    const ratio=w/h,portrait=ratio<1.15
    camera.aspect=ratio
    camera.fov=52+13*ease(.455,.57,p)
    camera.updateProjectionMatrix()
    const settle=ease(.002,.132,p)
    const startHeight=portrait?Math.max(46,24/ratio):Math.max(25,50/ratio)
    const focus=T.MathUtils.lerp(portrait?0:10.35,0,settle)
    const focusZ=T.MathUtils.lerp(portrait?7.95:0,0,settle)
    table.visible=p<.465
    if(table.visible)arrange(portrait,p)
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
    const depth=time<=33?sample(time,1,approachDepth):sample(time,2,walk)
    eye.lerp(new T.Vector3(sample(p,1,keys),sample(p,2,keys),depth),blend)
    aim.lerp(new T.Vector3(sample(p,4,keys),sample(p,5,keys),sample(p,6,keys)),blend)
    if(time>=30){
      const x=sample(time,1,walk)
      const y=1.63+(time>=75.8?level:0)
      eye.set(x,y,depth)
      // Ease changes of gaze without changing the lens position at narrow doors.
      const look=(axis:number)=>{
        const r=Math.min(.44,Math.abs(time-57),Math.abs(time-75.8),time-30,100-time)
        return (sample(time-r,axis,walk)+2*sample(time,axis,walk)+sample(time+r,axis,walk))*.25
      }
      const yaw=T.MathUtils.degToRad(look(3)),pitch=T.MathUtils.degToRad(look(4))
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
    const moving=view().moving
    const indoors=time>=28&&time<=97.8
    lightWalk=!!renderer&&((moving&&time>=21.1)||(slowWalk&&indoors))
    const lean=moving||lightWalk
    motionDetail.select(moving)
    landscape(lean)
    for(const {scan,standIn} of pots){
      standIn.visible=lean||!scan.children.length
      scan.visible=!standIn.visible
    }
    for(const {node,from,to,detailFrom,detailUntil} of phases){
      const a=from===to?1:ease(from,to,p)
      const preview=construction.get(node)
      // Stagger detail by sightline, independently of the construction clock.
      const distant=time<detailFrom||time>detailUntil||(!doors.includes(node)&&(
        (node.position.y>=level-.26&&time<62)||
        (node.position.y<=0&&time>70)
      ))
      const frontVisible=time>=21.1&&time<33.5&&(elevations.has(node)||doors.includes(node))
      const simplified=lean&&distant&&!!preview&&!frontVisible
      node.visible=a>.001&&!simplified
      node.scale.y=Math.max(a,.001)
      if(preview){
        preview.visible=simplified&&a>.001
        preview.scale.y=node.scale.y
      }
    }
    garden.node.scale.x=garden.node.scale.z=ease(.36,.399,p)
    doors.forEach((door,i)=>door.position.x=(i%2?1:-1)*1.05*(i<2?ease(.528,.595,p):ease(94.8,97.65,time)))
    lighting.interior(ease(28,34,time)*(1-ease(96,98,time)))
    const upstairs=ease(64,73,time)
    if(livingLamp)livingLamp.intensity=2.1*ease(28,34,time)*(1-upstairs)
    for(const lamp of lamps){
      if(lamp.position.x===-2)lamp.color.set(0xffc486).lerp(new T.Color(0xffdcaa),upstairs)
      lamp.position.y=2.43+level*upstairs
      lamp.intensity=4.25*ease(.18,.245,p)*(1-.65*Math.sin(Math.PI*upstairs))
    }
    fog.near=Math.max(20,eye.length()+9)
    fog.far=fog.near+65
    const outside=Math.max(ease(.38,.45,p)*(1-ease(27,31,time)),ease(95,98,time))
    sun.color.set(0xffe2bc).lerp(new T.Color(0xffd3a3),outside)
    sun.intensity=4.7-1.82*outside
    light.intensity=1.14-.45*outside
    fog.near-=outside*8
    fog.far-=outside*12
    outdoors.update(performance.now(),true,lean)
    const animate=!!gl&&"canCachePool" in lighting&&lighting.canCachePool&&!moving&&!view().reduced&&((time>21&&time<24.2)||time>97.8)
    if(animate&&!waves)waves=self.setInterval(ripple,1000/12)
    if(!animate&&waves){clearInterval(waves);waves=0}
    // No house geometry is visible on the drafting table.
    if(renderer)renderer.shadowMap.enabled=p>.04&&!lean
    last=p
    bounce.update(ease(.31,.45,p))
    const shade=ease(.35,.46,p)
    if(renderer)renderer.shadowMap.needsUpdate=!lean&&p>.04
    const started=performance.now()
    if(lightWalk&&renderer)travelLight.draw(renderer,camera)
    else lighting.draw(shade,moving,animate)
    // On drivers with long shader stalls, don't build a second set of
    // shadow and postprocessing programs on every stop of the walkthrough.
    if(indoors&&performance.now()-started>100)slowWalk=true
    if(!warmed){
      clearTimeout(warmTimer)
      if(indoors)warmed=true
      else if(!moving&&time<28&&view().visible){
        warmTimer=self.setTimeout(()=>{
          if(view().moving||!view().visible)return
          warmed=true
          prepareMaps()
        },350)
      }
    }
    if(animate&&!outdoors.syncPool(camera)){
      clearInterval(waves)
      waves=0
    }
    if(animate&&gl){
      if(waveFence)gl?.deleteSync(waveFence)
      waveFence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    }
  }
  function dispose(){
    clearTimeout(warmTimer)
    clearTimeout(uploadTimer)
    clearInterval(waves)
    motionDetail.dispose()
    travelLight.dispose()
    if(waveFence)gl?.deleteSync(waveFence)
    outdoors.dispose()
    clearTimeout(pending)
    finishes.disposeMaps()
    assets.dispose()
    bounce.dispose()
    lighting.dispose()
    Object.values(materials).forEach(m=>m.dispose())
    scene.traverse(obj=>{
      if(obj instanceof T.InstancedMesh)obj.dispose()
      if(obj instanceof T.Mesh){
        obj.geometry.dispose()
        obj.material.normalMap?.dispose()
        obj.material.roughnessMap?.dispose()
        obj.material.map?.dispose()
        obj.material.dispose()
      }
    })
    sun.shadow.dispose();renderer?.dispose()
  }
  return {render,dispose}
}
