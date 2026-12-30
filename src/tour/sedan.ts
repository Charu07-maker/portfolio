import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Cross-sections in metres. Local +Z is the nose of the car.
export function sedan(parent:T.Group,x:number,z:number){
  const paint=new T.MeshPhysicalMaterial({color:0x25475b,metalness:.62,roughness:.26,clearcoat:1,clearcoatRoughness:.085,envMapIntensity:1.7})
  const windowMat=new T.MeshPhysicalMaterial({color:0x101b21,metalness:.35,roughness:.12,clearcoat:1,envMapIntensity:1.6})
  const rubber=new T.MeshStandardMaterial({color:0x141517,roughness:.78})
  const chrome=new T.MeshStandardMaterial({color:0xc7c8c6,metalness:.83,roughness:.22,envMapIntensity:2})
  const red=new T.MeshPhysicalMaterial({color:0x7c0d0b,clearcoat:1,emissive:0x6d0805})
  const white=new T.MeshPhysicalMaterial({color:0xb7cad1,clearcoat:1,emissive:0xffedce,emissiveIntensity:1.15})
  const batches=new Map<T.Material,T.BufferGeometry[]>()
  function add(g:T.BufferGeometry,m:T.Material){
    const a=batches.get(m)??[]
    const geo=g.index?g.toNonIndexed():g
    geo.deleteAttribute('uv')
    if(!geo.attributes.normal)geo.computeVertexNormals()
    a.push(geo);batches.set(m,a)
  }
  function detail(m:T.Material,a:number,b:number,c:number,w:number,h:number,d:number,r=.008){
    add(new RoundedBoxGeometry(w,h,d,2,r).translate(a,b,c),m)
  }
  function strip(m:T.Material,p:number[][],r:number){
    add(new T.TubeGeometry(new T.CatmullRomCurve3(p.map(([a,b,c])=>new T.Vector3(a,b,c))),28,r,8),m)
  }
  function skin(m:T.Material,rows:number[][][]){
    const g=new T.BufferGeometry(),indices:number[]=[],n=rows[0].length
    g.setAttribute('position',new T.Float32BufferAttribute(rows.flat(2),3))
    for(let j=0;j<rows.length-1;j++)for(let i=0;i<n-1;i++){
      const a=j*n+i
      indices.push(a,a+1,a+n,a+n,a+1,a+n+1)
    }
    g.setIndex(indices);g.computeVertexNormals()
    m.side=T.DoubleSide
    add(g,m)
  }
  const span=(n:number)=>Array.from({length:n+1},(_,i)=>i/n)
  const width=(s:number)=>.913+.022*Math.sin(2.6*s)**2-.184*Math.pow(Math.abs(s)/2.27,8)
  const belt=(s:number)=>.947-.054*s-.135*Math.pow(s/2.27,8)
  const rows=span(120).map(u=>{
    const s=4.52*u-2.26,w=width(s),h=belt(s)
    const dist=Math.min(Math.abs(s+1.24),Math.abs(s-1.33))
    const arch=dist<.399?.35+Math.sqrt(.16-dist*dist):.172
    const edge=[[w-.069,arch],[w-.017,Math.max(arch,.39)],[w,.73],[w-.022,h-.055],[w-.086,h]]
    return [...edge.map(([a,b])=>[-a,b,s]),[0,h+.055,s],...edge.reverse().map(([a,b])=>[a,b,s])]
  })
  skin(paint,rows)
  for(const side of [-1,1]){
    const r=side<0?rows[0]:rows[rows.length-1]
    skin(paint,[r,r.map(([u,,v])=>[u,.19,v])])
    detail(rubber,0,.221,side*2.222,1.55,.12,.085,.033)
    if(side>0)detail(rubber,0,.18,0,1.59,.086,4.32)
    detail(rubber,side*.866,.186,0,.104,.07,1.73)
    for(const center of [-1.24,1.33]){
      const wheel=(g:T.BufferGeometry,m:T.Material,offset:number)=>add(g.translate(side*offset,.345,center),m)
      wheel(new T.TorusGeometry(.259,.086,16,56).rotateY(Math.PI/2),rubber,.807)
      wheel(new T.CylinderGeometry(.29,.29,.178,48).rotateZ(Math.PI/2),rubber,.799)
      wheel(new T.TorusGeometry(.233,.014,10,48).rotateY(Math.PI/2),chrome,.897)
      wheel(new T.CylinderGeometry(.055,.055,.037,24).rotateZ(Math.PI/2),chrome,.907)
      for(let k=0;k<10;k++)wheel(new RoundedBoxGeometry(.018,.194,.029,1,.006).translate(0,.133,0).rotateX(k*Math.PI/5),chrome,.902)
      strip(rubber,span(24).map(t=>{
        const a=t*Math.PI,c=center+.395*Math.cos(a)
        return [side*(width(c)-.007),.352+.395*Math.sin(a),c]
      }),.015)
    }
    detail(red,side*.568,.864,-2.261,.44,.081,.034,.015)
    detail(white,side*.55,.652,2.26,.432,.042,.035,.012)
    detail(chrome,side*.911,.834,.49,.023,.029,.187)
    detail(chrome,side*.911,.886,-.56,.023,.029,.187)
    strip(chrome,span(20).map(t=>{
      const s=-1.8+t*3.1
      return [side*(width(s)-.022),belt(s)-.053,s]
    }),.006)
    strip(rubber,[[side*.902,.25,-.29],[side*.922,.62,-.29],[side*.896,belt(-.29)-.048,-.29]],.005)
    detail(rubber,side*.898,.973,.784,.162,.042,.067)
    detail(paint,side*.946,1.015,.788,.135,.095,.195,.045)
  }
  // Glazed cabin with a continuous crown and swept pillars.
  function roof(u:number,v:number){
    const s=-1.786+3.13*u
    const f=Math.min(1,u/.334,(1-u)/.36)
    const crown=(1-Math.pow(1-f,1.28))*(.404+.14*u-.16*(u-.59)**2)
    const a=2*v-1
    return [a*(.83-.356*crown),belt(s)+.007+crown+.066*(1-a*a),s]
  }
  skin(windowMat,span(64).map(u=>span(16).map(v=>roof(u,v))))
  skin(paint,span(26).map(t=>span(16).map(v=>{
    const p=roof(.316+t*.344,v);p[1]+=.008;return p
  })))
  for(const side of [-1,1]){
    const sidePoint=(u:number,t:number)=>{
      const [a,b,s]=roof(u,1)
      return [side*(T.MathUtils.lerp(.847,a,t)+.019*Math.sin(t*Math.PI)),T.MathUtils.lerp(belt(s)-.01,b,t),s]
    }
    skin(windowMat,span(64).map(u=>span(4).map(t=>sidePoint(u,t))))
    strip(chrome,span(24).map(u=>sidePoint(u,0)),.012)
    strip(paint,span(32).map(u=>sidePoint(u,1)),.032)
    strip(rubber,span(6).map(t=>sidePoint(.462+.021*t,t)),.042)
    strip(paint,span(6).map(t=>sidePoint(.126+.184*t,t)),.05)
  }
  detail(rubber,0,.411,2.257,1.303,.246,.032,.015)
  for(let i=0;i<5;i++)detail(chrome,0,.332+i*.041,2.278,1.17,.008,.009)
  detail(chrome,0,.743,-2.268,1.418,.013,.015)
  detail(rubber,0,.562,-2.266,.49,.148,.022)
  detail(chrome,0,.567,-2.282,.415,.104,.012)
  for(const [material,geos] of batches){
    const mesh=new T.Mesh(mergeGeometries(geos),material)
    mesh.position.set(x,.043,z);mesh.castShadow=mesh.receiveShadow=true
    parent.add(mesh)
  }
}
