import { drawingSurface, drawingContext } from './platform'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

type Shadow=(parent:T.Group,x:number,z:number,w:number,d:number,y:number)=>void

export function studio(table:T.Group,shadow:Shadow){
  const desk=new T.Group()
  desk.position.y=-.503
  table.add(desk)
  const ink=0x203538,paper=0xfff6e4,brass=0xc29351
  const materials=new Map<number,T.MeshStandardMaterial>()
  function mat(color:number){
    if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({
      color,roughness:color===brass?.32:.68,metalness:color===brass?.8:0
    }))
    return materials.get(color)!
  }
  function item(x:number,z:number,angle:number,w:number,d:number){
    const group=new T.Group()
    group.position.set(x,0,z);group.rotation.y=angle
    desk.add(group)
    shadow(group,.04,.035,w*1.19,d*1.35,.003)
    return group
  }
  function mesh(g:T.Group,shape:T.BufferGeometry,color:number,x:number,y:number,z:number){
    const m=new T.Mesh(shape,mat(color))
    m.position.set(x,y,z);g.add(m)
    return m
  }
  function block(g:T.Group,x:number,y:number,z:number,w:number,h:number,d:number,color:number){
    return mesh(g,new RoundedBoxGeometry(w,h,d,1,.023),color,x,y,z)
  }
  function rod(g:T.Group,x:number,y:number,z:number,r:number,l:number,color:number,r2=r,n=32){
    const m=mesh(g,new T.CylinderGeometry(r,r2,l,n),color,x,y,z)
    m.rotation.z=-Math.PI/2
    return m
  }
  function print(g:T.Group,w:number,d:number,y:number,draw:(c:CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D)=>void){
    const sheet=drawingSurface()
    sheet.width=1024;sheet.height=Math.round(1024*d/w)
    draw(drawingContext(sheet))
    const tex=new T.CanvasTexture(sheet)
    tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
    const obj=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:tex,toneMapped:false}))
    obj.rotation.x=-Math.PI/2;obj.position.y=y;g.add(obj)
  }
  const scale=item(2.2,9.12,.095,13,.83)
  block(scale,0,.078,0,13,.15,.83,paper)
  print(scale,12.98,.8,.156,c=>{
    c.fillStyle='#eee7cf';c.fillRect(0,0,1024,64)
    c.fillStyle='#203130';c.font='bold 13px Arial'
    for(let i=0;i<=200;i++){
      const x=12+i*5
      c.fillRect(x,0,1.2,i%10===0?23:i%5?8:15)
      c.fillRect(x,55,1,10)
      if(i%10===0)c.fillText(String(i/10),x-4,39)
    }
    c.fillStyle='#995031';c.fillRect(0,46,1024,6)
  })
  function pencil(x:number,z:number,a:number,color:number){
    const group=item(x,z,a,6.7,.39)
    rod(group,-.1,.16,0,.16,5.6,color,.16,6)
    rod(group,2.98,.16,0,.038,.56,0xe4b47c,.157)
    rod(group,3.33,.16,0,.002,.14,ink,.038)
    rod(group,-3.04,.16,0,.161,.28,brass)
    rod(group,-3.31,.16,0,.153,.26,0xe4a18b)
  }
  pencil(3.5,10.48,.12,ink);pencil(2.8,11.24,.05,0xd58925)
  for(let j=0;j<2;j++){
    const roll=item(-1+j*.8,-9.4-j*1.55,.065,15.3,1.5)
    const tube=mesh(roll,new T.CylinderGeometry(.68,.68,15.3,64,1,true),paper,0,.68,0)
    tube.material.side=T.DoubleSide;tube.rotation.z=Math.PI/2
    for(const end of [-1,1]){
      const lip=mesh(roll,new T.RingGeometry(.46,.68,64),0xe2d5bd,end*7.65,.68,0)
      lip.rotation.y=end*Math.PI/2
      rod(roll,end*4,.68,0,.694,.24,0x996347)
    }
    rod(roll,0,.68,0,.465,15.14,0x897361)
    block(roll,0,1.33,.199,14.96,.014,.026,0xbba88a)
  }
  const board=item(21.1,10.81,-.09,8.65,4.9)
  block(board,0,.098,0,8.65,.19,4.9,ink)
  print(board,8.54,4.82,.2,c=>{
    c.fillStyle='#263a37';c.fillRect(0,0,1024,580)
    c.fillStyle='#f7eada';c.font='27px Arial'
    c.fillText('FINISHES    /    01',47,62)
    c.font='22px Arial'
    for(const [i,name] of ['WALNUT','TRAVERTINE','SAGE LINEN'].entries())c.fillText(name,55+318*i,532)
  })
  for(let i=0;i<3;i++){
    const sample=new T.Group()
    sample.position.set((i-1)*2.65,.2,0)
    board.add(sample)
    block(sample,0,.09,0,2.34,.18,3.22,paper)
    print(sample,2.32,3.2,.184,c=>{
      c.fillStyle=['#8a5032','#dbc6a7','#718270'][i];c.fillRect(0,0,1024,1420)
      for(let n=0;n<18000;n++){
        const x=Math.random()*1024,y=Math.random()*1416
        c.fillStyle=n%2?'#301c1122':'#fff7dc33'
        if(i===0)c.fillRect(x+9*Math.sin(y*.01+x*.005),y,1.9,150*Math.random())
        if(i===1)c.fillRect(x,y,Math.random()*23,Math.random()*6)
        if(i===2)c.fillRect(x,y,7,11)
      }
    })
  }
  const cup=item(25.2,-10.76,.36,4.4,4.4)
  function pottery(profile:number[][],color:number){
    return mesh(cup,new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),64),color,0,0,0)
  }
  pottery([[0,0],[1.14,0],[2.14,.17],[2.16,.235],[2.07,.265],[1.05,.101],[0,.101]],paper)
  pottery([[0,.102],[.77,.102],[1.04,.38],[1.21,1.66],[1.15,1.7],[1.09,1.65],[.95,.48],[0,.42]],paper)
  pottery([[0,1.45],[1.077,1.45],[1.08,1.48],[0,1.48]],0x452418)
  const handle=mesh(cup,new T.TorusGeometry(.52,.116,12,48),paper,1.42,.92,0)
  handle.scale.x=1.03
  mesh(cup,new T.TorusGeometry(1.061,.028,10,64),0xbf8345,0,1.485,0).rotation.x=Math.PI/2
  const triangle=item(15.8,-10.86,-.085,7.2,4.7)
  const shape=new T.Shape()
  shape.moveTo(-3.6,2.24);shape.lineTo(-3.6,-2.24);shape.lineTo(3.6,-2.24);shape.closePath()
  const hole=new T.Path()
  hole.moveTo(-2.96,1.12);hole.lineTo(1.47,-1.63);hole.lineTo(-2.96,-1.63);hole.closePath()
  shape.holes.push(hole)
  const square=mesh(triangle,new T.ExtrudeGeometry(shape,{depth:.105,bevelEnabled:false}),0x294849,0,.008,0)
  square.rotation.x=-Math.PI/2
  for(let i=0;i<70;i++)block(triangle,-3.52+i*.1,.117,2.2-(i%5?.03:.1),.016,.006,i%5?.12:.26,paper)
  const positions=desk.children.map(obj=>obj.position.clone())
  return (portrait:boolean,p:number)=>{
    const retreat=T.MathUtils.smoothstep(p,.025,.19)
    desk.visible=retreat<1
    desk.rotation.y=portrait?-Math.PI/2:0
    desk.position.z=portrait?-2.4:0
    desk.children.forEach((child,i)=>{
      const pos=positions[i]
      child.position.z=pos.z+Math.sign(pos.z)*((portrait?2.55:0)+retreat*18)
    })
  }
}
