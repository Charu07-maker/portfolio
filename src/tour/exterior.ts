import { drawingSurface, drawingContext } from './platform'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {Water} from 'three/addons/objects/Water.js'
import {sedan} from './sedan'
import type {palette} from './living'

type Finishes=ReturnType<typeof palette>
type Contact=(parent:T.Group,x:number,z:number,w:number,d:number,y:number)=>void
const glow=new T.MeshBasicMaterial({color:new T.Color(5.6,2.85,1.07)})
function box(g:T.Group,x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material){
  const geometry=new RoundedBoxGeometry(w,h,d,2,.006)
  const {uv,position:p,normal:n}=geometry.attributes
  for(let i=0;i<p.count;i++){
    const u=Math.abs(n.getX(i))>.5?p.getZ(i)+z:p.getX(i)+x
    const v=Math.abs(n.getY(i))>.5?p.getZ(i)+z:p.getY(i)+y
    uv.setXY(i,u,v)
  }
  const mesh=new T.Mesh(geometry,m)
  mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=m!==glow
  g.add(mesh)
  return mesh
}
function wash(g:T.Group,x:number,y:number,z:number,w:number,h:number,angle:number,power:number,rotation=0){
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
    uniforms:{intensity:{value:power}},
    vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 st;uniform float intensity;
      void main(){
        float d=abs(2.*st.x-1.)/(.2+.78*st.y);
        float strength=pow(1.-st.y,2.)*(1.-smoothstep(.0,1.,d));
        gl_FragColor=vec4(1.,.48,.14,strength*intensity);
      }`
  }))
  mesh.position.set(x,y,z);mesh.rotation.order='YXZ';mesh.rotation.set(angle,rotation,0);g.add(mesh)
}
// Batch repeated trim and paving per material within the same build phase.
function batchBoxes(g:T.Group){
  const batches=new Map<T.Material,T.Mesh[]>()
  for(const mesh of g.children){
    if(!(mesh instanceof T.Mesh)||!(mesh.geometry instanceof RoundedBoxGeometry))continue
    const batch=batches.get(mesh.material)??[]
    batch.push(mesh);batches.set(mesh.material,batch)
  }
  for(const [m,items] of batches){
    if(items.length<2)continue
    const parts=items.map(mesh=>{
      mesh.updateMatrix()
      mesh.removeFromParent()
      return mesh.geometry.applyMatrix4(mesh.matrix)
    })
    const result=new T.Mesh(mergeGeometries(parts),m)
    result.castShadow=result.receiveShadow=m!==glow;g.add(result)
    parts.forEach(p=>p.dispose())
  }
}
export function facade(g:T.Group,m:Finishes,upper:number,gpu=true){
  const cladding=m.stone.clone()
  cladding.color.set(0xd3bd96)
  cladding.roughness=.91
  const seam=new T.MeshStandardMaterial({color:0x978773})
  box(g,-5.1,1.56,5.121,3.798,3.12,.04,seam)
  for(let row=0;row<6;row++){
    const n=row%2?4:3
    let start=-7
    for(let col=0;col<n;col++){
      const width=n===4&&(col===0||col===3)?3.8/6:3.8/3
      box(g,start+width/2,.26+.52*row,5.153,width-.009,.508,.055,cladding)
      start+=width
    }
  }
  for(const x of [-6.26,-3.89]){
    for(const sign of [-1,1]){
      box(g,x,1.58+sign*.276,5.239,.103,.013,.094,glow)
      wash(g,x,1.58+sign*.831,5.183,1.34,1.102,sign>0?0:Math.PI,1.85)
    }
  }
  // Recessed glazing beads, anodised cover caps and sliding tracks.
  // All trim belongs to the existing wall group on its own floor.
  const frame=new T.MeshStandardMaterial({color:0x383c3e,metalness:.76,roughness:.35})
  for(const [cx,width,count] of [[0,6.4,6],[5.13,2.7,3]]){
    for(let i=0;i<=count;i++){
      if(cx===0&&i===3)continue
      const x=cx-width/2+i*width/count
      box(g,x,1.43,5.069,.038,2.845,.016,frame)
      box(g,x,1.43,4.93,.029,2.845,.013,frame)
    }
    for(const y of [.065,2.796])box(g,cx,y,5.038,width,.019,.052,frame)
  }
  for(const z of [5.101,5.162])box(g,0,.012,z,4.32,.022,.014,frame)
  for(let j=0;j<11;j++){
    const x=3.39+j*.17
    for(const y of [.048,3.014])box(g,x,y,5.2,.082,.065,.246,frame)
  }
  // A slim drip edge casts a shadow under the timber soffit.
  box(g,0,3.032,6.079,14.84,.024,.062,frame)
  box(g,0,3.069,5.855,14.75,.018,.032,glow)
  box(g,0,3.084,6.103,14.86,.046,.032,m.dark)
  if(upper){
    for(let i=1;i<15;i++){
      const x=-7.3+i*14.6/15
      for(const y of [.141,.938])box(g,x,y,6.849,.074,.046,.019,m.brass)
    }
    box(g,0,1.108,6.82,14.59,.026,.074,m.walnut)
  }
  if(gpu)batchBoxes(g)
}

function plants(g:T.Group,shadow:Contact){
  let seed=153
  const random=()=> (seed=seed*16807%2147483647)/2147483647
  const xyz:number[]=[],colors:number[]=[],indices:number[]=[]
  const green=new T.Color(),stem=new T.Color(0x203528)
  function tuft(x:number,z:number,h:number,n:number,broad=false){
    for(let j=0;j<n;j++){
      const a=random()*Math.PI*2,l=h*(.46+.68*random()),lean=.19+random()*.8
      const c=Math.cos(a),s=Math.sin(a),base=h*random()*.21
      const width=l*(broad?.116:.033)
      green.setHSL(.17+random()*.112,.29+random()*.23,.104+.22*random())
      const k=xyz.length/3
      for(let i=0;i<=4;i++){
        const t=i/4,r=base+lean*l*t**1.55,w=width*(1-t)*(.64+Math.sin(t*3))
        for(const side of [-1,1]){
          xyz.push(x+c*r+s*side*w,.003+l*(t-.32*lean*t**3),z+s*r-c*side*w)
          const col=stem.clone().lerp(green,t).multiplyScalar(side===1?1:.78)
          colors.push(col.r,col.g,col.b)
        }
        const p=k+i*2
        if(i)indices.push(p-2,p-1,p,p,p-1,p+1)
      }
    }
  }
  for(const sign of [-1,1]){
    for(let j=0;j<85;j++){
      tuft(sign*(8.19+random()*.68),4+random()*13,.26+.57*random(),15,j%4===0)
      tuft(sign*(2.97+random()*4.94),5.56+random()*1.19,.21+.4*random(),14,j%3===0)
    }
    for(let j=0;j<96;j++)tuft(sign*(1.74+random()*.22),6.92+random()*9.9,.118+random()*.17,9)
    for(let j=0;j<56;j++){
      const x=sign*(1.99+random()*(sign>0?1.12:6.48))
      tuft(x,15.27+random()*1.4,.28+random()*.67,18,j%2===0)
    }
    for(let i=0;i<7;i++)shadow(g,sign*8.43,5+i*1.86,2.15,2.62,.008)
    for(let j=0;j<6;j++)shadow(g,sign*(2.86+j*.89),5.96,1.9,1.61,.008)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(indices);geo.computeVertexNormals()
  const plants=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.79}))
  plants.userData.indicesPerBlade=24
  plants.receiveShadow=true;g.add(plants)
  return plants
}

function pool(g:T.Group,m:Finishes){
  const wet=m.stone.clone()
  wet.clearcoat=.68;wet.clearcoatRoughness=.19;wet.roughness=.74
  const x=-4.86,z=11.36
  box(g,x,.048,z,5.71,.096,6.04,m.dark)
  for(const side of [-1,1]){
    for(let i=0;i<8;i++){
      box(g,x+(i-3.5)*5.71/8,.128,z+side*2.915,.706,.067,.21,wet)
      box(g,x+side*2.74,.128,z+(i-3.5)*5.62/8,.23,.067,.695,wet)
    }
  }
  const steel=new T.MeshPhysicalMaterial({color:0xd7dedf,metalness:.93,roughness:.18,envMapIntensity:2})
  for(const sx of [-6.71,-6.19]){
    const path=new T.CatmullRomCurve3([[14.266,.162],[14.266,.614],[14.17,.769],[13.912,.742],[13.78,.585],[13.78,.1]].map(([a,b])=>new T.Vector3(sx,b,a)))
    const rail=new T.Mesh(new T.TubeGeometry(path,42,.024,12),steel)
    rail.castShadow=true;g.add(rail)
    box(g,sx,.171,14.266,.11,.024,.11,steel)
  }
  const n=256,rgba=new Uint8Array(n*n*4)
  for(let j=0;j<n*n;j++){
    const u=j%n*Math.PI*2/n,v=(j>>8)*Math.PI*2/n
    rgba.set([128+12*Math.sin(8*u+3*Math.sin(7*v))+7*Math.sin(23*u-9*v),
      128+13*Math.cos(7*v+3*Math.sin(4*u))+6*Math.cos(17*v+12*u),254,255],j*4)
  }
  const normal=new T.DataTexture(rgba,n,n)
  normal.wrapS=normal.wrapT=T.RepeatWrapping;normal.magFilter=normal.minFilter=T.LinearFilter;normal.needsUpdate=true
  const water=new Water(new T.PlaneGeometry(5.25,5.62),{
    textureWidth:768,textureHeight:768,waterNormals:normal,distortionScale:.235,
    waterColor:0x098690,sunDirection:new T.Vector3(-.43,.36,.82).normalize(),sunColor:0xffdfa9
  })
  water.rotation.x=-Math.PI/2;water.position.set(x,.123,z)
  const shader=water.material
  shader.uniforms.travelling={value:false}
  shader.uniforms.size.value=14
  shader.fragmentShader='uniform bool travelling;\n'+shader.fragmentShader.replace('float rf0 = 0.02;', 'float rf0 = 0.085;')
    .replace('vec3 outgoingLight = albedo;',`
      vec2 coord=worldPosition.xz-vec2(-4.86,11.36);
      vec2 tile=coord+surfaceNormal.xz*.22;
      float depth=smoothstep(.0,.48,min(2.625-abs(tile.x),2.81-abs(tile.y)));
      float caustic=sin(21.*tile.x+2.*sin(11.*tile.y+time))+cos(26.*tile.y+sin(14.*tile.x-time));
      vec2 grid=abs(fract(tile*6.)-.5);
      float aa=max(.008,fwidth(max(grid.x,grid.y)));
      float lines=smoothstep(.48-aa,.48+aa,max(grid.x,grid.y));
      float sunFleck=pow(max(0.,1.-abs(caustic)*.67),6.);
      vec3 bed=mix(vec3(.05,.44,.41),vec3(.005,.178,.21),depth);
      if(tile.y < -1.72 && tile.x > 1.48)bed+=vec3(.08,.16,.14)*floor((tile.x-1.48)*3.);
      bed*=1.-.20*lines+.34*sunFleck+.21*pow(max(0.,caustic*.5),5.);
      bed*=mix(.72,1.,getShadowMask());
      bed=mix(bed,vec3(.013,.18,.21),.23*depth);
      vec3 reflected=travelling?vec3(.34,.49,.59)+surfaceNormal.x*.08:reflectionSample;
      vec3 outgoingLight=mix(bed,reflected+specularLight,reflectance);
    `)
  g.add(water)
  return {water,dispose(){normal.dispose();shader.uniforms.mirrorSampler.value.renderTarget?.dispose()}}
}

function backdrop(g:T.Group){
  const sky=new T.Mesh(new T.SphereGeometry(98,48,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 dir;
    void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 dir;
      void main(){
        vec3 v=normalize(dir);
        float sun=max(dot(v,normalize(vec3(-4.5,5.8,16.))),0.);
        vec3 sky=mix(vec3(.93,.52,.34),vec3(.115,.235,.46),smoothstep(-.045,.32,v.y));
        sky=mix(sky,vec3(.028,.076,.18),smoothstep(.21,.82,v.y));
        sky+=vec3(1.,.58,.23)*(pow(sun,14.)*.69+pow(sun,220.)*1.9+pow(sun,22000.)*6.);
        gl_FragColor=vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  sky.renderOrder=-10
  g.add(sky)
  // Two distant treelines behind the individual foreground trees.
  let seed=472
  const random=()=> (seed=seed*16807%2147483647)/2147483647
  for(const layer of [0,1]){
    const canvas=drawingSurface()
    canvas.width=4096;canvas.height=384
    const ctx=drawingContext(canvas)
    ctx.fillStyle=layer?'#47543b':'#736d58';ctx.fillRect(0,249,4096,135)
    for(let k=0;k<370;k++){
      const x=random()*4096,r=23+random()*51,y=194+48*Math.cos(x*.009)+24*Math.sin(x*.039)-random()*56
      ctx.fillStyle=(layer?['#3e5238','#455535','#50613e','#344e38']:['#796e55','#686c58','#647160'])[Math.floor(random()*(layer?4:3))]
      ctx.beginPath();ctx.ellipse(x,y+70,r*.81,98,0,0,Math.PI*2);ctx.fill()
      for(let i=0;i<150;i++){
        const a=random()*Math.PI*2,d=r*Math.sqrt(random())
        ctx.beginPath();ctx.arc(x+Math.cos(a)*d,y+Math.sin(a)*d,1+random()*8,0,Math.PI*2);ctx.fill()
      }
    }
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;map.repeat.x=3
    const radius=layer?37:51
    const belt=new T.Mesh(new T.CylinderGeometry(radius,radius,layer?11:16,96,1,true),new T.MeshBasicMaterial({map,side:T.BackSide,alphaTest:.38}))
    belt.position.y=layer?4.6:6.8;belt.rotation.y=layer*1.6;g.add(belt)
  }
}

export function exterior(g:T.Group,m:Finishes,shadow:Contact,gpu=true){
  backdrop(g)
  const grass=plants(g,shadow)
  const surface=pool(g,m)
  sedan(g,5.44,12.66)
  const paver=m.stone.clone()
  paver.color.set(0xbab4a7);paver.roughness=.96
  const slate=m.stone.clone()
  slate.color.set(0x807c72);slate.roughness=.9
  box(g,0,.008,7.05+11*.435,2.405,.016,10.41,m.dark)
  for(let i=0;i<12;i++)box(g,0,.021,7.05+i*.87,2.4,.016,.834,paver)
  box(g,5.44,.012,12.79,3.6,.024,11.2,m.dark)
  for(let row=0;row<16;row++)for(let col=0;col<4;col++)
    box(g,5.44+(col-1.5)*.9,.033,7.54+row*.7,.89,.02,.69,slate)
  for(let i=0;i<34;i++)box(g,3.73+i*.103,.051,16.44,.04,.009,.1,m.brass)
  for(const side of [-1,1]){
    for(let i=0;i<7;i++){
      const px=side*1.72,pz=7.48+i*1.2
      box(g,px,.51,pz,.144,.09,.144,glow)
      // Soft-edged pool of light on the path inside the raised border.
      const falloff=new T.ShaderMaterial({
        transparent:true,depthWrite:false,blending:T.AdditiveBlending,
        vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:'varying vec2 st;void main(){vec2 d=st*2.-1.;gl_FragColor=vec4(1.,.59,.25,.24*pow(1.-smoothstep(.0,1.,length(d)),2.));}'
      })
      const spill=new T.Mesh(new T.PlaneGeometry(1.86,1.34),falloff)
      spill.position.set(side*1.26,.034,pz)
      spill.rotation.x=-Math.PI/2
      g.add(spill)
    }
    for(let i=0;i<5;i++){
      const pz=7.2+i*2.27
      wash(g,side*9.147,.81,pz,1.84,1.56,0,1.6,-side*Math.PI/2)
      box(g,side*8.93,.137,pz,.12,.065,.14,glow)
    }
  }
  for(const px of [-8,-5.4,-2.7,2.64,8.17])wash(g,px,.91,17.344,2.43,1.8,0,2.1,Math.PI)
  for(const px of [-6.83,-3.4,3.14,6.95]){
    wash(g,px,.77,5.21,1.64,1.54,0,1.25)
    box(g,px,.068,5.49,.14,.026,.14,glow)
  }
  box(g,0,.02,20.1,42,.037,3.43,slate)
  // Keep the planar reflection when only the small waves are changing.
  if(gpu)batchBoxes(g)
  const water=surface.water,reflect=water.onBeforeRender
  // A plain mesh shares the animated shader but never invokes Water's
  // reflection camera. The full scene already captured that view.
  const ripples=new T.Scene()
  const overlay=new T.Mesh(water.geometry,water.material)
  overlay.matrixAutoUpdate=false
  ripples.add(overlay)
  let dirty=true,fast=false
  water.onBeforeRender=function(...args){
    if(!dirty||fast)return
    dirty=false;reflect.apply(this,args)
  }
  return {
    ripples,
    syncPool(camera:T.Camera){
      overlay.matrix.copy(water.matrixWorld)
      overlay.matrixWorldNeedsUpdate=true
      const clip=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      return new T.Frustum().setFromProjectionMatrix(clip).intersectsBox(new T.Box3().setFromObject(water))
    },
    update(time:number,changed:boolean,moving=false){
      fast=moving
      grass.visible=!moving
      water.material.uniforms.travelling.value=moving
      dirty ||=changed
      water.material.uniforms.time.value=time*.00054
    },
    dispose(){surface.dispose()}
  }
}
