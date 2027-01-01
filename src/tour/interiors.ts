import { drawingSurface, drawingContext } from './platform'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { palette } from './living'

export function interiors(m:ReturnType<typeof palette>, illuminate:(m:T.MeshStandardMaterial)=>void, marble:T.MeshStandardMaterial){
  const {walnut,brass,stone,wool,linen,clay,dark,sage,plaster}=m
  const lights:T.Mesh[]=[]
  const lit=new T.MeshBasicMaterial({color:new T.Color(4.6,2.55,1.1)})
  function tinted(base:T.MeshPhysicalMaterial,color:number){
    const mat=base.clone()
    mat.color.set(color)
    illuminate(mat)
    return mat
  }
  const cream=tinted(linen,0xfff0d9),porcelain=tinted(clay,0xffefd8)
  const silk=tinted(cream,0xfff7de)
  silk.emissive.set(0xffac57);silk.emissiveIntensity=1.55;silk.side=T.DoubleSide
  const sheer=tinted(cream,0xfff9ed)
  sheer.side=T.DoubleSide;sheer.transparent=true;sheer.opacity=.32;sheer.depthWrite=false
  // A dark drafting screen with a dimensioned elevation.
  const drawing=drawingSurface()
  drawing.width=768;drawing.height=416
  const ctx=drawingContext(drawing)
  ctx.fillStyle='#1c272d';ctx.fillRect(0,0,768,416)
  ctx.strokeStyle='#34424a'
  for(let i=0;i<768;i+=24){
    ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,416);ctx.moveTo(0,i);ctx.lineTo(768,i);ctx.stroke()
  }
  ctx.strokeStyle='#d0dfdf';ctx.lineWidth=2
  for(const y of [76,195,314]){
    ctx.strokeRect(91,y,574,10)
    if(y<314)for(let i=0;i<9;i++)ctx.strokeRect(108+i*60,y+15,54,101)
  }
  for(let i=0;i<19;i++)ctx.strokeRect(112+i*8,94,3,97)
  ctx.strokeStyle='#d8a76b';ctx.strokeRect(91,345,574,1)
  ctx.fillStyle='#c1d0d1';ctx.font='16px monospace'
  ctx.fillText('SOUTH ELEVATION     1 / 100',90,384)
  const map=new T.CanvasTexture(drawing);map.colorSpace=T.SRGBColorSpace
  const screen=new T.MeshPhysicalMaterial({color:0x151a20,map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.64,roughness:.27,clearcoat:.45})
  const glass=new T.MeshPhysicalMaterial({color:0xf8ffff,transparent:true,opacity:.09,roughness:.06,ior:1.5,depthWrite:false})
  const shades=[tinted(linen,0x436475),sage,linen]
  function attach(parent:T.Group){
    function add(g:T.BufferGeometry,mat:T.Material,x:number,y:number,z:number){
      const mesh=new T.Mesh(g,mat)
      mesh.position.set(x,y,z)
      mesh.castShadow=mat!==lit&&mat!==silk&&!mat.transparent
      mesh.receiveShadow=true
      if(mat===lit||mat===silk)lights.push(mesh)
      parent.add(mesh)
      return mesh
    }
    function slab(x:number,y:number,z:number,w:number,h:number,d:number,mat:T.Material,r=.006){
      const g=new RoundedBoxGeometry(w,h,d,2,r)
      const {uv,normal,position:p}=g.attributes
      for(let i=0;i<p.count;i++){
        const u=Math.abs(normal.getX(i))>.5?p.getZ(i)+z:p.getX(i)+x
        const v=Math.abs(normal.getY(i))>.5?p.getZ(i)+z:p.getY(i)+y
        if(mat===walnut&&h>Math.max(w,d))uv.setXY(i,v,u)
        else uv.setXY(i,u,v)
      }
      return add(g,mat,x,y,z)
    }
    function cylinder(x:number,y:number,z:number,r:number,h:number,mat:T.Material,top=r){
      return add(new T.CylinderGeometry(top,r,h,48),mat,x,y,z)
    }
    function stem(points:number[][],r:number,mat:T.Material){
      const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)))
      return add(new T.TubeGeometry(curve,24,r,12),mat,0,0,0)
    }
    function shade(x:number,y:number,z:number,r:number,h:number){
      const g=new T.CylinderGeometry(r*.77,r,h,128,1,true),p=g.attributes.position
      for(let i=0;i<p.count;i++){
        const k=i%129%2?1.024:.976
        p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*k)
      }
      g.computeVertexNormals()
      add(g,silk,x,y,z)
      cylinder(x,y-h*.5,z,r*.98,.006,lit)
      cylinder(x,y+h*.5,z,r*.78,.008,brass)
    }
    function books(x:number,y:number,z:number,k:number){
      for(let i=0;i<k;i++){
        slab(x,y+.014,z,.213,.028,.147,[clay,cream,linen,dark][i%4],.003).rotation.y=.06*Math.sin(4*x+i*2)
        y+=.028
      }
    }
    function pot(x:number,y:number,z:number,scale:number){
      cylinder(x,y+.064*scale,z,.071*scale,.128*scale,porcelain,.092*scale)
      cylinder(x,y+.128*scale,z,.085*scale,.006,dark)
      for(let i=0;i<15;i++){
        const a=i*2.4,reach=(.09+.05*Math.cos(i*5))*scale
        const leaf=add(new T.SphereGeometry(1,12,8),i%3?sage:clay,x+Math.sin(a)*reach*.5,y+(.205+.024*Math.sin(i))*scale,z+Math.cos(a)*reach*.5)
        leaf.scale.set(.036*scale,.13*scale,.009*scale)
        leaf.rotation.set(.3+reach*3,a,0,'YXZ')
      }
    }
    function windowFinish(side:number,accent:number){
      slab(side*6.886,.615,2.46,.2,.042,2.68,stone)
      for(const z of [1.146,3.774])slab(side*6.933,1.693,z,.095,2.112,.025,plaster)
      slab(side*6.939,2.76,2.46,.096,.029,2.61,plaster)
      slab(side*7,1.7,2.46,.012,2.08,2.56,glass)
      slab(side*6.739,2.96,2.46,.16,.044,3.04,brass)
      for(const edge of [-1,1])for(const back of [true,false]){
        const g=new T.PlaneGeometry(1,1,96,24),p=g.attributes.position
        for(let i=0;i<p.count;i++){
          const u=g.attributes.uv.getX(i),v=g.attributes.uv.getY(i)
          const wave=2*Math.PI*u*(back?11:6)+.21*Math.sin(5*v+u*7)
          const width=back?1.46:.32+.095*(1-v)
          p.setXYZ(i,side*((back?6.773:6.676)+.031*Math.sin(wave)+.009*Math.cos(2*wave)),.048+2.898*v+.008*(1-v)*Math.sin(21*u),2.46+edge*(1.462-u*width))
          g.attributes.uv.setXY(i,u*width,v*2.9)
        }
        g.computeVertexNormals()
        const curtain=shades[accent]
        curtain.side=T.DoubleSide
        add(g,back?sheer:curtain,0,0,0)
      }
    }
    function bedroom(x:number,head:number,dir:number,index:number){
      const accent=shades[index]
      const mid=head+dir*1.1
      slab(x,.022,mid,2.55,.029,2.93,wool)
      for(const off of [.0,.04])slab(x,.037,mid+dir*(1.35-off),2.43,.003,.016,accent,.001)
      slab(x,.081,mid,1.7,.088,2.02,dark)
      slab(x,.212,mid,1.88,.176,2.2,walnut)
      slab(x,1.399,head-dir*.195,2.58,2.782,.09,walnut)
      for(let j=0;j<22;j++)slab(x-1.218+j*.116,1.43,head-dir*.126,.085,2.69,.048,walnut)
      slab(x,1.815,head-dir*.087,1.54,.9,.03,walnut)
      slab(x,.63,head,2,.99,.09,walnut)
      for(let i=-3;i<=3;i++)slab(x+i*.272,.725,head+dir*.066,.264,.755,.052,accent,.01)
      slab(x,2.813,head-dir*.13,2.64,.054,.104,walnut)
      slab(x,2.844,head-dir*.13,2.56,.01,.065,lit)
      slab(x,2.782,head-dir*.079,2.56,.009,.027,lit)
      for(const side of [-1,1]){
        const a=x+side*1.15,z=head+dir*.25
        slab(a,.236,z,.34,.448,.42,walnut)
        slab(a,.468,z,.348,.025,.425,stone)
        for(const h of [.141,.35]){
          slab(a,h,z+dir*.217,.324,.198,.02,walnut)
          cylinder(a,h,z+dir*.239,.015,.027,brass).rotation.x=Math.PI/2
        }
        cylinder(a,.49,z,.082,.02,brass)
        cylinder(a,.576,z,.079,.155,side<0?clay:porcelain,.038)
        cylinder(a,.699,z,.013,.097,brass)
        shade(a,.837,z,.138,.212)
        const cushion=new RoundedBoxGeometry(.54,.375,.185,8,.086)
        const p=cushion.attributes.position
        for(let i=0;i<p.count;i++){
          const u=p.getX(i),v=p.getY(i),w=p.getZ(i)
          const t=Math.max(Math.abs(u)/.27,Math.abs(v)/.188)
          p.setXYZ(i,u,v-.021*Math.cos(u*12),w*(1.32-.52*t*t)+.009*Math.sin(41*u+8*v)*t)
        }
        cushion.computeVertexNormals()
        add(cushion,side<0?accent:wool,x+side*.32,.859,head+dir*.773).rotation.set(dir*-.16,side*.13,side*.065)
      }
    }
    function kitchen(){
      for(let j=0;j<9;j++){
        const x=-3.25+j*.6
        slab(x,.486,-4.54,.594,.816,.654,walnut)
        slab(x,2.296,-4.695,.594,1.225,.385,walnut)
        for(const h of [.32,.73]){
          slab(x,h,-4.202,.588,h<.5?.45:.347,.021,walnut)
          slab(x,h+.106,-4.168,.24,.017,.05,brass)
        }
        slab(x,1.726,-4.489,.49,.013,.025,brass)
      }
      slab(-.85,.049,-4.57,5.39,.083,.5,dark)
      slab(-.85,1.674,-4.535,5.39,.012,.028,lit)
      // Mitred waterfall island with a shadow line and flush brass inlay.
      slab(-1,.973,-1.66,3.7,.084,1.1,marble,.004)
      slab(-1,.922,-1.136,3.47,.017,.026,dark)
      slab(-1,.909,-1.127,3.47,.008,.017,brass,.002)
      for(const edge of [-1,1])slab(-1+edge*1.81,.47,-1.66,.08,.922,1.10,marble,.004)
      slab(-1,.902,-1.16,3.42,.013,.028,lit)
      for(const x of [-2.13,-1.03,.07]){
        cylinder(x,2.745,-1.66,.009,.79,dark)
        cylinder(x,3.12,-1.66,.071,.04,brass)
        cylinder(x,2.352,-1.66,.038,.076,brass)
        cylinder(x,2.225,-1.66,.19,.205,brass,.092)
        cylinder(x,2.118,-1.66,.179,.013,lit)
        cylinder(x,2.128,-1.66,.195,.012,dark)
        cylinder(x,2.366,-1.66,.051,.018,brass)
        cylinder(x,.716,-.69,.224,.029,brass)
        const seat=add(new T.SphereGeometry(1,44,24),sage,x,.755,-.69)
        seat.scale.set(.228,.063,.228)
      }
      for(const x of [-1.58,-.72])cylinder(x,.985,-4.63,.035,.058,brass)
      cylinder(-1.15,.971,-4.71,.051,.032,brass)
      stem([[-1.15,.956,-4.71],[-1.15,1.316,-4.71],[-1.15,1.39,-4.58],[-1.15,1.34,-4.415],[-1.15,1.25,-4.415]],.019,brass)
      for(let i=0;i<2;i++){
        const x=-.54+i*.27,h=.315+i*.135
        slab(x,.956+h/2,-4.796,.253,h,.032,i?walnut:stone,.01)
        slab(x,.977+h,-4.796,.075,.102,.032,i?walnut:stone,.01)
      }
      pot(-1.99,.956,-4.55,1.25)
      const bowl=new T.LatheGeometry([[0,0],[.102,0],[.196,.058],[.224,.11],[.216,.116],[.181,.071],[.09,.025],[0,.025]].map(([r,h])=>new T.Vector2(r,h)),64)
      add(bowl,clay,.24,1.015,-1.65)
      for(let i=0;i<6;i++){
        const a=i*2*Math.PI/5
        const fruit=add(new T.SphereGeometry(.065,28,18),i%2?linen:sage,.24+(i===5?0:.12*Math.cos(a)),i===5?1.162:1.138,-1.65+(i===5?0:.12*Math.sin(a)))
        fruit.scale.y=.91
        cylinder(fruit.position.x,fruit.position.y+.061,fruit.position.z,.004,.021,walnut)
      }
      slab(-.626,1.025,-1.74,.63,.02,.432,walnut).rotation.y=.13
      for(let i=0;i<3;i++)cylinder(-.65,1.045+i*.019,-1.74,.155,.019,porcelain,.173)
      cylinder(-.27,1.026,-1.48,.047,.022,brass)
      cylinder(-.27,1.095,-1.48,.062,.12,porcelain,.071)
    }
    function study(){
      slab(5.48,.785,.85,2.18,.09,.76,walnut)
      slab(5.48,.835,.97,1.01,.01,.432,sage,.004)
      slab(5.48,.855,.712,.302,.03,.185,brass)
      cylinder(5.48,.981,.712,.023,.224,dark)
      slab(5.48,1.253,.72,.92,.52,.052,dark)
      add(new T.PlaneGeometry(.893,.485),screen,5.48,1.255,.749)
      slab(5.48,.85,1.04,.474,.019,.157,dark)
      for(let i=0;i<5;i++)slab(5.48,.863,.982+i*.029,.458,.008,.023,walnut,.003)
      books(4.707,.83,.987,3)
      pot(6.26,.83,.694,.98)
      cylinder(6.12,.842,1.024,.083,.024,brass)
      stem([[6.12,.85,1.024],[6.12,1.326,1.024],[6.01,1.454,1.024],[6.002,1.432,1.024]],.011,brass)
      cylinder(6.002,1.369,1.024,.106,.126,clay,.045)
      cylinder(6.002,1.303,1.024,.098,.009,lit)
      slab(5.48,1.537,.174,1.94,.06,.302,walnut)
      slab(5.48,1.498,.234,1.85,.016,.027,lit)
      for(let i=0;i<13;i++){
        const h=.212+.072*Math.sin(7*i)
        const x=4.68+i*.069
        slab(x,1.567+h/2,.192,.064,h,.196,[cream,sage,walnut,linen][i%4],.003)
        slab(x,1.566+h*.77,.292,.051,.009,.005,brass,.002)
      }
      pot(6.191,1.567,.196,.88)
      for(const x of [4.714,6.246]){
        slab(x,1.496,.191,.024,.026,.22,brass)
        slab(x,1.427,.092,.024,.15,.025,brass)
      }
    }
    return {bedroom,windowFinish,kitchen,study,slab,cylinder}
  }
  return {attach,lights}
}
