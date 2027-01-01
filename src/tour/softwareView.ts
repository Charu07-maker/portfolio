import * as T from 'three'
import type { View } from './platform'

// WebGL can be disabled by a browser or device policy. Project the *same*
// meshes and drafting canvases with the tour camera in that case. The worker
// keeps a bounded depth buffer and uses simpler lighting and trim geometry.
type Paper={pixels:Uint8ClampedArray,w:number,h:number,repeatX:number,repeatY:number}
type Vertex={x:number,y:number,z:number,u:number,v:number}
const point=():Vertex=>({x:0,y:0,z:0,u:0,v:0})

export function softwareView(canvas:HTMLCanvasElement|OffscreenCanvas,scene:T.Scene,camera:T.PerspectiveCamera,view:()=>View){
  const ctx=canvas.getContext('2d',{alpha:false}) as CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D
  const planes=new WeakMap<T.Texture,Paper>()
  const simple=new WeakMap<T.BufferGeometry,T.BufferGeometry>()
  const color=new T.Color(),tint=new T.Color(),world=new T.Matrix4(),modelView=new T.Matrix4()
  const frustum=new T.Frustum(),clip=new T.Matrix4(),sphere=new T.Sphere()
  const sight=new T.Vector3()
  const normal=new T.Vector3(),light=new T.Vector3(-.44,.82,.52).normalize()
  const normalMatrix=new T.Matrix3(),a=point(),b=point(),c=point(),p=point(),q=point()
  let w=0,h=0,fx=0,fy=0,frame:ImageData,depth=new Float32Array(0)
  let paper:Paper|undefined,opacity=1,red=0,green=0,blue=0
  let moving=false
  const near=camera.near

  function paperFor(map:T.CanvasTexture){
    const found=planes.get(map)
    if(found)return found
    const source=map.image as HTMLCanvasElement
    const w=source.width,h=source.height
    const pixels=source.getContext('2d')!.getImageData(0,0,w,h).data
    const sheet={pixels,w,h,repeatX:map.repeat.x,repeatY:map.repeat.y}
    planes.set(map,sheet)
    return sheet
  }
  // Interpolate reciprocal depth. The same interpolation corrects the
  // paper texture as the camera tilts away from the overhead drawing.
  function raster(A:Vertex,B:Vertex,C:Vertex){
    const az=1/A.z,bz=1/B.z,cz=1/C.z
    const ax=w*.5+A.x*az*fx,ay=h*.5-A.y*az*fy
    const bx=w*.5+B.x*bz*fx,by=h*.5-B.y*bz*fy
    const cx=w*.5+C.x*cz*fx,cy=h*.5-C.y*cz*fy
    const left=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),right=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)))
    const top=Math.max(0,Math.ceil(Math.min(ay,by,cy))),bottom=Math.min(h-1,Math.floor(Math.max(ay,by,cy)))
    if(left>right||top>bottom)return
    const area=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy)
    if(Math.abs(area)<.03)return
    const dx=(by-cy)/area,dy=(cx-bx)/area,ex=(cy-ay)/area,ey=(ax-cx)/area
    const pixels=frame.data,tex=paper
    const dz=dx*(az-cz)+ex*(bz-cz),tx=-dx-ex
    for(let y=top;y<=bottom;y++){
      // Clip each span before shading. Thin oblique surfaces and walls
      // crossing the near plane otherwise visit most of the viewport.
      const u0=dx*(left-cx)+dy*(y-cy),v0=ex*(left-cx)+ey*(y-cy),t0=1-u0-v0
      let lo=0,hi=right-left
      if(dx>0)lo=Math.max(lo,(-u0-.000001)/dx)
      else if(dx<0)hi=Math.min(hi,(-u0-.000001)/dx)
      else if(u0<-.000001)continue
      if(ex>0)lo=Math.max(lo,(-v0-.000001)/ex)
      else if(ex<0)hi=Math.min(hi,(-v0-.000001)/ex)
      else if(v0<-.000001)continue
      if(tx>0)lo=Math.max(lo,(-t0-.000001)/tx)
      else if(tx<0)hi=Math.min(hi,(-t0-.000001)/tx)
      else if(t0<-.000001)continue
      lo=Math.ceil(lo)
      if(lo>hi)continue
      let u=u0+dx*lo,v=v0+ex*lo,z=cz+u*(az-cz)+v*(bz-cz)
      const end=y*w+left+Math.floor(hi)
      for(let i=y*w+left+lo;i<=end;i++,u+=dx,v+=ex,z+=dz){
        if(z<depth[i])continue
        const t=1-u-v
        let r=red,g=green,b=blue,alpha=opacity
        if(tex){
          const s=(u*az*A.u+v*bz*B.u+t*cz*C.u)*tex.repeatX/z
          const k=(u*az*A.v+v*bz*B.v+t*cz*C.v)*tex.repeatY/z
          const j=4*(Math.floor((s-Math.floor(s))*tex.w)+(tex.h-1-Math.floor((k-Math.floor(k))*tex.h))*tex.w)
          r*=tex.pixels[j]/255;g*=tex.pixels[j+1]/255;b*=tex.pixels[j+2]/255
          alpha*=tex.pixels[j+3]/255
        }
        const j=i*4
        if(alpha>=.999)depth[i]=z
        pixels[j]=pixels[j]+(r-pixels[j])*alpha
        pixels[j+1]=pixels[j+1]+(g-pixels[j+1])*alpha
        pixels[j+2]=pixels[j+2]+(b-pixels[j+2])*alpha
      }
    }
  }
  function edge(out:Vertex,A:Vertex,B:Vertex){
    const f=(near-A.z)/(B.z-A.z)
    out.x=A.x+f*(B.x-A.x);out.y=A.y+f*(B.y-A.y);out.z=near
    out.u=A.u+f*(B.u-A.u);out.v=A.v+f*(B.v-A.v)
  }
  function clipped(A:Vertex,B:Vertex,C:Vertex){
    // A is on the opposite side of the near plane to B and C.
    edge(p,A,B);edge(q,A,C)
    if(A.z>=near)raster(A,p,q)
    else {raster(p,B,C);raster(p,C,q)}
  }
  function vertex(out:Vertex,geo:T.BufferGeometry,i:number){
    const pos=geo.attributes.position,uv=geo.attributes.uv
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),e=modelView.elements
    out.x=e[0]*x+e[4]*y+e[8]*z+e[12]
    out.y=e[1]*x+e[5]*y+e[9]*z+e[13]
    out.z=-(e[2]*x+e[6]*y+e[10]*z+e[14])
    if(paper&&uv){out.u=uv.getX(i);out.v=uv.getY(i)}
  }
  function proxy(g:T.BufferGeometry){
    if(g.type!=='RoundedBoxGeometry'){
      if(!moving)return g
      const cached=simple.get(g)
      if(cached)return cached
      if(g instanceof T.SphereGeometry){
        const {radius,phiStart,phiLength,thetaStart,thetaLength}=g.parameters
        simple.set(g,new T.SphereGeometry(radius,7,5,phiStart,phiLength,thetaStart,thetaLength))
      }else if(g instanceof T.CylinderGeometry){
        const {radiusTop,radiusBottom,height,openEnded,thetaStart,thetaLength}=g.parameters
        simple.set(g,new T.CylinderGeometry(radiusTop,radiusBottom,height,10,1,openEnded,thetaStart,thetaLength))
      }else if(g instanceof T.PlaneGeometry&&g.attributes.position.count>400){
        // Sample the original drape, including its folded edges.
        const {widthSegments:n,heightSegments:m}=g.parameters
        const indices:number[]=[]
        for(let y=0;y<m;y+=4)for(let x=0;x<n;x+=4){
          const i=y*(n+1)+x,j=Math.min(m,y+4)*(n+1)+x,d=Math.min(4,n-x)
          indices.push(i,j,i+d,j,j+d,i+d)
        }
        const coarse=new T.BufferGeometry()
        coarse.attributes=g.attributes
        simple.set(g,coarse.setIndex(indices))
      }
      return simple.get(g)??g
    }
    let shape=simple.get(g)
    if(!shape){
      g.computeBoundingBox()
      const size=g.boundingBox!.getSize(new T.Vector3()),center=g.boundingBox!.getCenter(new T.Vector3())
      shape=new T.BoxGeometry(size.x,size.y,size.z).translate(center.x,center.y,center.z)
      simple.set(g,shape)
    }
    return shape
  }
  // Opposing depth samples cancel on a flat surface and add contrast
  // at joints. Keep the original drawing sheets free of post-processing.
  function contactShade(){
    const pixels=frame.data
    const step=Math.max(2,Math.round(h/170))
    const offsets=[step,w*step,step*3*(w+1),step*3*(w-1)]
    const margin=step*3
    for(let y=margin;y<h-margin;y++)for(let i=y*w+margin,end=(y+1)*w-margin;i<end;i++){
      const center=depth[i]
      if(center<.032)continue
      let shadow=0
      for(let j=0;j<4;j++){
        const d=offsets[j],a=depth[i-d]-center,b=depth[i+d]-center
        if(a+b<=0)continue
        const scale=center*(j<2?.012:.045)
        if(Math.max(a,b)<center*center*.58)shadow+=Math.min(1,(a+b)/scale)
      }
      if(shadow>0){
        const factor=1-.081*shadow
        pixels[i*4]*=factor;pixels[i*4+1]*=factor;pixels[i*4+2]*=factor
      }
    }
  }
  // Reconstruct the surface under each pixel from reciprocal depth.
  // Add local lighting without tracing secondary rays on CPU-only devices.
  function roomExposure(){
    const m=camera.matrixWorld.elements,pixels=frame.data
    for(let y=0,i=0;y<h;y++){
      const v=(h*.5-y)/fy
      const ox=m[4]*v-m[8],oy=m[5]*v-m[9],oz=m[6]*v-m[10]
      for(let x=0;x<w;x++,i++){
        if(depth[i]<.036)continue
        const d=1/depth[i],u=(x-w*.5)/fx
        const X=m[12]+d*(ox+m[0]*u),Y=m[13]+d*(oy+m[1]*u),Z=m[14]+d*(oz+m[2]*u)
        let warm=0,level=1
        if(Math.abs(X)<7.18&&Math.abs(Z)<5.055&&Y>-.03&&Y<6.6){
          const height=Y>3.33?Y-3.4:Y
          const window=Math.max(0,1-Math.abs(Z-4.8)*.17)
          level=.84+.19*window+.06*Math.min(1,height)
          if(Y<3.2&&Z<-.7&&X>-3.6&&X<1.88){
            const dx=X+1.03-1.1*Math.max(-1,Math.min(1,Math.round((X+1.03)/1.1)))
            const r=dx*dx+(Z+1.66)**2
            warm+=.34/(1+4*r+2*(Y-1.03)**2)+.56/(1+8*((Z+4.74)**2+(Y-1.61)**2))
          }
          if(Math.abs(X)>4.1){
            const dz=Z-(X<0&&Y>3.33?3.77:.65)
            warm+=.52/(1+4*((Math.abs(Math.abs(X)-5.55)-1.15)**2+(height-.83)**2+dz*dz))
          }
        }else if(X> -7.485&&X< -2.235&&Z>8.55&&Z<14.17&&Math.abs(Y+.357)<.004){
          // Ripples and refracted caustics on the shallow pool bed.
          const ripple=Math.sin(13*X+2*Math.sin(Z*4))+Math.cos(16*Z+Math.sin(7*X))
          const fresnel=(1-Math.min(1,(m[13]-Y)/d))**4
          const glint=1/(1+22*ripple*ripple)
          const j=i*4
          pixels[j]=11+93*fresnel+23*glint
          pixels[j+1]=101+72*fresnel+48*glint+10*ripple
          pixels[j+2]=108+75*fresnel+39*glint+8*ripple
          continue
        }else if(Z>5.12&&Z<5.38&&X< -3.2&&Y>0){
          const dx=Math.min(Math.abs(X+6.26),Math.abs(X+3.89))
          const dy=Math.abs(Y%3.4-1.58)
          warm=.74*Math.max(0,1-dx/(.15+dy*.38))*Math.max(0,1-dy*.63)
        }
        const j=i*4
        pixels[j]=pixels[j]*(level*1.025+warm)+warm*26
        pixels[j+1]=pixels[j+1]*(level+warm*.55)+warm*12
        pixels[j+2]=pixels[j+2]*(level*.978+warm*.18)+4
      }
    }
  }
  const transparent:T.Mesh[]=[]
  function mesh(object:T.Mesh){
    const mat=object.material as T.MeshStandardMaterial
    const water=object.type==='Water'||(mat instanceof T.ShaderMaterial&&mat.uniforms.mirrorSampler)
    if(!mat.color&&!water)return
    const geo=proxy(object.geometry),pos=geo.attributes.position
    if(!geo.boundingSphere)geo.computeBoundingSphere()
    const instances=object instanceof T.InstancedMesh?object:null
    const lit=!(mat instanceof T.MeshBasicMaterial)
    const colors=mat.vertexColors?geo.attributes.color:null
    const blade=object.userData.indicesPerBlade as number|undefined
    const cull=mat.side===T.FrontSide
    paper=mat.map instanceof T.CanvasTexture?paperFor(mat.map):undefined
    opacity=mat.opacity
    for(let j=0;j<(instances?.count??1);j++){
      if(instances){instances.getMatrixAt(j,world);world.premultiply(object.matrixWorld)}
      else world.copy(object.matrixWorld)
      sphere.copy(geo.boundingSphere!).applyMatrix4(world)
      if(!frustum.intersectsSphere(sphere))continue
      if(moving&&sphere.radius*fy<1.25*sphere.center.distanceTo(camera.position))continue
      if(mat.userData.glazing){
        sight.subVectors(camera.position,sphere.center).normalize()
        normal.set(0,0,1).transformDirection(world)
        opacity=mat.opacity+.66*(1-Math.abs(normal.dot(sight)))**5
      }
      if(water)color.setHex(0x378d8e)
      else color.copy(mat.color)
      if(instances?.instanceColor){instances.getColorAt(j,tint);color.multiply(tint)}
      if(mat.emissive)color.add(tint.copy(mat.emissive).multiplyScalar(mat.emissiveIntensity))
      color.convertLinearToSRGB()
      modelView.multiplyMatrices(camera.matrixWorldInverse,world)
      normalMatrix.getNormalMatrix(world)
      const index=geo.index?.array,ns=geo.attributes.normal
      for(let k=0,count=index?.length??pos.count;k<count;k+=3){
        if(moving&&blade&&k%blade===0&&k%(blade*5)!==0){k+=blade-3;continue}
        const i=index?index[k]:k
        vertex(a,geo,i);vertex(b,geo,index?index[k+1]:k+1);vertex(c,geo,index?index[k+2]:k+2)
        const A=a.z>=near,B=b.z>=near,C=c.z>=near
        if(!A&&!B&&!C)continue
        if(cull&&A&&B&&C&&
          a.x*(b.y*c.z-b.z*c.y)+a.y*(b.z*c.x-b.x*c.z)+a.z*(b.x*c.y-b.y*c.x)<=0)continue
        if(colors)color.fromBufferAttribute(colors,i).convertLinearToSRGB()
        let power=1
        if(lit&&ns){
          normal.set(ns.getX(i),ns.getY(i),ns.getZ(i)).applyNormalMatrix(normalMatrix)
          power=.76+.25*Math.max(0,normal.dot(light))+.095*normal.y
        }
        red=255*color.r*power;green=255*color.g*power;blue=255*color.b*power
        if(A&&B&&C)raster(a,b,c)
        else if(B===C)clipped(a,b,c)
        else if(A===C)clipped(b,c,a)
        else clipped(c,a,b)
      }
    }
  }
  return {
    select(_lights:T.Mesh[]){},
    interior(_value:number){},
    draw(_strength:number,inMotion=false){
      moving=inMotion
      const {width,height,ratio,progress}=view()
      const budget=moving?166000:progress===0?1900000:980000
      const scale=Math.min(moving?ratio:Math.max(1.5,ratio),Math.sqrt(budget/(width*height)))
      const nextW=Math.max(1,Math.round(width*scale)),nextH=Math.max(1,Math.round(height*scale))
      if(nextW!==w||nextH!==h){
        canvas.width=w=nextW;canvas.height=h=nextH
        frame=ctx.createImageData(w,h);depth=new Float32Array(w*h)
      }
      depth.fill(0)
      const sky=new Uint32Array(frame.data.buffer)
      for(let y=0;y<h;y++){
        const shade=Math.round(44*Math.min(1,y/h*2))
        sky.fill(0xffe5c9a6+shade*257,y*w,(y+1)*w)
      }
      camera.updateMatrixWorld()
      scene.updateMatrixWorld()
      clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      frustum.setFromProjectionMatrix(clip)
      fx=w*.5*camera.projectionMatrix.elements[0];fy=h*.5*camera.projectionMatrix.elements[5]
      transparent.length=0
      scene.traverseVisible(m=>{
        if(!(m instanceof T.Mesh))return
        if(m.material.transparent)transparent.push(m)
        else mesh(m)
      })
      if(!moving&&progress>.045)contactShade()
      if(progress>.21)roomExposure()
      transparent.forEach(mesh)
      ctx.putImageData(frame,0,0)
    },
    dispose(){transparent.length=0}
  }
}
