// Bake a low-resolution field of sky visibility and indoor occlusion off the UI
// thread. Coordinates are metres in the finished house, before the build animation.
const nx=120,ny=60,nz=88,nxy=nx*ny,total=nxy*nz
const index=(x:number,y:number,z:number)=>x+y*nx+z*nxy
self.onmessage=({data}:{data:number[][]})=>{
  const solid=new Uint32Array(total)
  const light=new Uint8Array(total*2)
  for(const [x,y,z,w,h,d,color] of data){
    const left=Math.max(0,Math.floor(60+8*(x-w/2))),right=Math.min(nx,Math.ceil(60+8*(x+w/2)))
    const base=Math.max(0,Math.floor(3+8*y)),top=Math.min(ny,Math.ceil(3+8*(y+h)))
    const back=Math.max(0,Math.floor(44+8*(z-d/2))),front=Math.min(nz,Math.ceil(44+8*(z+d/2)))
    if(right<=left)continue
    for(let k=back;k<front;k++)for(let j=base;j<top;j++)
      solid.fill(color||1,index(left,j,k),index(right,j,k))
  }
  // Stratified directions on a sphere. Paths exiting the house see the sky.
  const rays=Array.from({length:48},(_,i)=>{
    const v=(i+.5)/24-1,a=2.39996323*i,r=Math.sqrt(1-v*v)
    const steps:number[]=[]
    for(let t=1;t<=83;t++){
      const x=Math.round(Math.cos(a)*r*t),y=Math.round(v*t),z=Math.round(Math.sin(a)*r*t)
      steps.push(x,y,z,index(x,y,z))
    }
    return steps
  })
  for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
    const id=index(x,y,z)
    if(solid[id])continue
    let sky=0,room=0
    for(const ray of rays){
      let k=0
      for(;k<ray.length;k+=4){
        const u=x+ray[k],v=y+ray[k+1],w=z+ray[k+2]
        if(u<0||u>=nx||v<0||v>=ny||w<0||w>=nz){
          sky+=1;break
        }
        if(solid[id+ray[k+3]])break
      }
      room+=Math.min(1,k/40)
    }
    light[2*id]=Math.round(255*sky/rays.length)
    light[2*id+1]=Math.max(1,Math.round(255*room/rays.length))
  }
  // Extend values into the walls, then filter neighbouring probes to avoid seams.
  const temp=new Uint8Array(light.length)
  for(let pass=0;pass<4;pass++){
    for(let z=1;z<nz-1;z++)for(let y=1;y<ny-1;y++)for(let x=1;x<nx-1;x++){
      const i=index(x,y,z)*2
      let a=light[i]*3,b=light[i+1]*3,n=light[i+1]?3:0
      for(const delta of [-2,2,-2*nx,2*nx,-2*nxy,2*nxy]){
        if(!light[i+1+delta])continue
        n++;a+=light[i+delta];b+=light[i+1+delta]
      }
      if(n){temp[i]=Math.round(a/n);temp[i+1]=Math.round(b/n)}
    }
    light.set(temp)
  }
  // One diffuse bounce. Use the irradiance in the last empty cell on
  // each ray and tint it by the first surface hit, in linear colour.
  const indirect=new Uint8Array(total*4)
  // Store sun visibility in the unused alpha channel. Follow the key light
  // direction through partitions and furniture, with a small penumbra.
  const sunlight=[-.023,0,.023].map(delta=>Array.from({length:nz},(_,i)=>{
    const z=i+1
    return [Math.round(z*(-4.5/16+delta)),Math.round(z*(5.8/16-delta)),z]
  }))
  const linear=Float32Array.from({length:256},(_,i)=>(i/255)**2.2)
  for(let z=4;z<84;z++)for(let y=3;y<57;y++)for(let x=4;x<116;x++){
    const id=index(x,y,z)
    if(solid[id])continue
    let r=0,g=0,b=0
    for(const ray of rays){
      let prev=id
      for(let k=0;k<ray.length;k+=4){
        const u=x+ray[k],v=y+ray[k+1],w=z+ray[k+2]
        if(u<0||u>=nx||v<0||v>=ny||w<0||w>=nz)break
        const next=id+ray[k+3],color=solid[next]
        if(color){
          const power=(light[2*prev]*3+light[2*prev+1]*.38)/(1+k*.012)
          r+=linear[(color>>16)&255]*power
          g+=linear[(color>>8)&255]*power
          b+=linear[color&255]*power
          break
        }
        prev=next
      }
    }
    indirect[4*id]=Math.min(255,r/rays.length)
    indirect[4*id+1]=Math.min(255,g/rays.length)
    indirect[4*id+2]=Math.min(255,b/rays.length)
    sunRay: for(const ray of sunlight){
      for(const [dx,dy,dz] of ray){
        if(x+dx<0||y+dy>=ny||z+dz>=nz)break
        if(solid[index(x+dx,y+dy,z+dz)])continue sunRay
      }
      indirect[4*id+3]+=85
    }
  }
  self.postMessage({light,indirect})
}
export {}
