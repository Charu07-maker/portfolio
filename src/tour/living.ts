import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// One metre of surface. Sample a periodic height field for correlated fibre
// colour, tangent normals, pore occlusion and microsurface roughness.
function surface(kind:string, color:number, roughness:number, relief:number){
  const n=512, size=n*n
  let seed=341
  const random=()=> (seed=seed*16807%2147483647)/2147483647
  const noise=Float32Array.from({length:size},()=>random()-.5)
  const at=(x:number,y:number)=>((y&511)<<9)+(x&511)
  function field(x:number,y:number,k:number){
    const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b
    const sample=(i:number,j:number)=>noise[at(i&(k-1),j&(k-1))]
    return (1-v)*((1-u)*sample(a,b)+u*sample(a+1,b))+v*((1-u)*sample(a,b+1)+u*sample(a+1,b+1))
  }
  const h=new Float32Array(size)
  for(let i=0;i<size;i++){
    const x=i%512,y=i>>9
    const cloud=field(x/64,y/64,8)+.45*field(x/16,y/16,32)
    const thread=Math.sin(x*Math.PI/2)+Math.cos(y*Math.PI/2)
    const vein=Math.sin(y*.392699+cloud*5+Math.sin(x*Math.PI/128))
    h[i]=kind==='walnut'||kind==='brass'? .32*vein+.54*field(x/32,y,512)+noise[i]*.14 :
      kind==='stone'?cloud*.42+vein*.085+noise[i]*.12-(noise[i]>.47?.32:0):
      kind==='plaster'?cloud*.65+.19*noise[i]+.12*field(x/4,y/4,128):
      kind==='linen'?thread*.14+noise[i]*.48:noise[i]*.63+field(x/4,y/4,128)*.59
  }
  function map(channel:number){
    const data=new Uint8ClampedArray(size*4)
    for(let i=0;i<size;i++){
      const x=i%512,y=i>>9
      let a=231+h[i]*(kind==='plaster'?12:49),b=a,c=a
      if(channel===1){
        const dx=(h[at(x-1,y)]-h[at(x+1,y)])*relief,dy=(h[at(x,y-1)]-h[at(x,y+1)])*relief
        const s=127/Math.hypot(dx,dy,1)
        a=128+dx*s;b=128+dy*s;c=128+s
      }
      if(channel===2){a=255+Math.min(0,h[i])*68;b=roughness*255-h[i]*42;c=0}
      data[i*4]=a;data[i*4+1]=b;data[i*4+2]=c;data[i*4+3]=255
    }
    const tex=new T.DataTexture(new Uint8Array(data.buffer),n,n)
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.generateMipmaps=true;tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter
    tex.anisotropy=4
    if(!channel)tex.colorSpace=T.SRGBColorSpace
    tex.needsUpdate=true
    return tex
  }
  const arm=map(2)
  return new T.MeshPhysicalMaterial({color,map:map(0),normalMap:map(1),aoMap:arm,roughnessMap:arm})
}

export function palette(illuminate:(m:T.MeshStandardMaterial)=>void){
  const wool=surface('boucle',0xe6dac5,.93,1.12)
  const linen=surface('linen',0xc26038,.81,.52)
  const plaster=surface('plaster',0xead8bb,.84,.18)
  const walnut=surface('walnut',0x805539,.45,.18)
  const brass=surface('brass',0xe6b36a,.34,.1)
  const stone=surface('stone',0xead7ae,.38,.24)
  brass.metalness=.93;brass.anisotropy=.72
  for(const m of [wool,linen]){
    m.sheen=.68;m.sheenColor.set(0xfff4df);m.sheenRoughness=.78
  }
  const sage=wool.clone();sage.color.set(0x757c58)
  const clay=stone.clone();clay.clearcoat=.85;clay.clearcoatRoughness=.18;clay.color.set(0x43655c)
  const dark=new T.MeshStandardMaterial({color:0x35251d})
  for(const m of [wool,linen,plaster,walnut,brass,stone,sage,clay,dark])illuminate(m)
  return {wool,linen,plaster,walnut,brass,stone,sage,clay,dark}
}

export function furnish(parent:T.Group,illuminate:(m:T.MeshStandardMaterial)=>void,materials:ReturnType<typeof palette>){
  const {wool,linen,plaster,walnut,brass,stone,sage,clay,dark}=materials
  function add(g:T.BufferGeometry,m:T.Material,x:number,y:number,z:number){
    const mesh=new T.Mesh(g,m)
    mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true
    parent.add(mesh)
    return mesh
  }
  function trim(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material,r=.005){
    const g=new RoundedBoxGeometry(w,h,d,2,r)
    const uv=g.attributes.uv
    for(let i=0;i<uv.count;i++){
      const u=uv.getX(i)*d,v=uv.getY(i)*h
      if(m===walnut&&h>d)uv.setXY(i,v+x,u+z)
      else uv.setXY(i,u+z,v+y)
    }
    return add(g,m,x,y,z)
  }
  // The finished partition is flush with the backs of the framed prints.
  trim(-4.011,1.563,.64,.016,3.125,6,plaster)
  trim(-3.995,.07,.64,.018,.12,6,walnut)
  trim(-3.992,3.133,.64,.024,.01,6,dark,.003)
  trim(-3.947,3.016,.64,.112,.064,6,plaster)
  const led=new T.MeshBasicMaterial({color:new T.Color(5.8,3.05,1.14)})
  trim(-3.954,3.053,.64,.05,.01,5.96,led,.003)
  for(const z of [4.14,-2.86]){
    for(const side of [-1,1])trim(-3.99,1.18,z+side*.532,.026,2.34,.074,walnut)
    trim(-3.99,2.38,z,.026,.064,1.138,walnut)
  }
  trim(-3.995,1.1,3.426,.016,.112,.105,brass)
  for(const z of [3.406,3.446])trim(-3.983,1.1,z,.009,.061,.032,dark,.003)
  // Bound wool rug, with irregular woven stripes.
  const rug=wool.clone();rug.color.set(0xffffff)
  const g=new RoundedBoxGeometry(3.9,.023,3.45,2,.009)
  rug.color.set(0xe9dbc3)
  for(let i=0;i<g.attributes.uv.count;i++){
    const p=g.attributes.position
    g.attributes.uv.setXY(i,p.getX(i),p.getZ(i))

  }

  illuminate(rug)
  add(g,rug,-1.7,.020,1.67)
  for(const edge of [-1,1])for(const offset of [0,.022,.065]){
    const line=add(new T.PlaneGeometry(3.69,offset===0?.025:.008),sage,-1.7,.032,1.67+edge*(1.61-offset))
    line.rotation.x=-Math.PI/2
  }
  function pillow(z:number,m:T.Material,tilt:number,width:number){
    const shape=new RoundedBoxGeometry(.24,.47,width,10,.112)
    const pos=shape.attributes.position
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),v=pos.getZ(i)
      const edge=Math.max(Math.abs(y)/.235,Math.abs(v)*2/width)
      const crease=.013*Math.sin(44*v+5*y)*edge**3+.006*Math.sin(79*y+v*12)
      pos.setXYZ(i,x*(1.34-.68*edge**2)+crease,y-.035*Math.cos(v*10)*Math.max(0,y*4),v*(.93+.12*Math.abs(y)*4))
    }
    shape.computeVertexNormals()
    add(shape,m,-3.257,.814,z).rotation.set(tilt,.09,.28)
  }
  pillow(2.56,wool,-.14,.49);pillow(2.035,linen,.11,.44);pillow(.77,sage,-.12,.51)
  const cloth=new T.PlaneGeometry(1,1,72,96)
  // Coordinates sampled from sofa_02's centre section in finished metres.
  const seam=new T.CatmullRomCurve3([
    [-3.4,.578],[-3.35,.60],[-3.17,.63],[-2.945,.624],[-2.846,.61],
    [-2.767,.571],[-2.733,.527],[-2.724,.412],[-2.712,.18]
  ].map(([x,y])=>new T.Vector3(x,y,0)))
  const points=cloth.attributes.position
  for(let i=0;i<points.count;i++){
    const u=cloth.attributes.uv.getX(i),v=cloth.attributes.uv.getY(i)
    const path=seam.getPointAt(v)
    const drop=T.MathUtils.smoothstep(v,.56,.7)
    const fold=(.027+.017*Math.sin(31*u+v*3)+.009*Math.sin(51*u-v*5)+.009*Math.cos(18*u))
    points.setXYZ(i,path.x+drop*fold,path.y+fold*(1-drop)+.016*Math.sin(u*11)*drop,1.11+.55*u+.085*v)
  }
  cloth.computeVertexNormals()
  const throwMat=wool.clone();throwMat.side=T.DoubleSide;illuminate(throwMat)
  add(cloth,throwMat,0,0,0)
  // A travertine plinth and a fine brass stem support the pleated shade.
  const x=-3.38,z=-.186
  add(new T.CylinderGeometry(.168,.175,.055,64),stone,x,.036,z)
  add(new T.CylinderGeometry(.012,.012,1.43,24),brass,x,.778,z)
  const shade=new T.CylinderGeometry(.184,.253,.34,192,1,true)
  const p=shade.attributes.position
  for(let i=0;i<p.count;i++){
    const s=i%193%2?.983:1.017
    p.setX(i,p.getX(i)*s);p.setZ(i,p.getZ(i)*s)
  }
  shade.computeVertexNormals()
  const silk=linen.clone();silk.color.set(0xffefd3);silk.side=T.DoubleSide
  silk.emissive.set(0xffb55f);silk.emissiveIntensity=1.32
  const lamp=add(shade,silk,x,1.535,z)
  lamp.castShadow=false
  const bulb=add(new T.SphereGeometry(.051,24,16),led,x,1.48,z)
  bulb.castShadow=false
  const practical=new T.PointLight(0xffbe80,2.1,2.55,2)
  practical.position.set(x,1.51,z);parent.add(practical)
  // Shallow glazed dish on the free side of the coffee table.
  const profile=[[0,0],[.057,0],[.065,.009],[.125,.046],[.13,.062],[.125,.066],[.109,.049],[.055,.022],[0,.02]]
  add(new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),56),clay,-1.435,.453,1.56)
  for(const [i,[dx,dz]] of [[-.045,.018],[.04,.027],[.008,-.05]].entries()){
    const skin=stone.clone();skin.color.set(i===1?0xb4a538:0xef8523);skin.roughness=.99
    add(new T.SphereGeometry(.043,24,16),skin,-1.435+dx,.522,1.56+dz).scale.y=.94
  }
  for(let i=0;i<3;i++){
    trim(-3.976,1.845,.52+i*1.06,.054,1.13,.84,walnut)
    trim(-3.941,1.845,.52+i*1.06,.016,1.072,.782,plaster)
  }
  // Fixed side of the entrance glazing, clear of the sliding doors.
  trim(-2.14,2.93,4.763,2.13,.031,.036,brass)
  trim(-2.14,.055,4.867,2.1,.042,.118,stone)
  trim(-3.18,1.496,4.853,.038,2.8,.114,plaster)
  const sheer=linen.clone()
  sheer.color.set(0xfff9ee);sheer.transparent=true;sheer.opacity=.5
  sheer.depthWrite=false;sheer.side=T.DoubleSide
  const panel=new T.PlaneGeometry(1.98,2.77,144,20)
  const pt=panel.attributes.position
  for(let i=0;i<pt.count;i++){
    const u=panel.attributes.uv.getX(i),v=panel.attributes.uv.getY(i)
    pt.setXYZ(i,pt.getX(i)+.018*Math.sin(10*v+u*6)*(1-v),pt.getY(i),
      .046*Math.sin(u*88+v*.45)+.012*Math.sin(u*176)+.01*Math.cos(u*23+v))
  }
  panel.computeVertexNormals()
  add(panel,sheer,-2.14,1.532,4.739).castShadow=false
  return [lamp,bulb]
}
