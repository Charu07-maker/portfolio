// One metre of surface. Sample a periodic height field for correlated fibre
// colour, tangent normals, pore occlusion and microsurface roughness.
function generate(kind:string, roughness:number, relief:number){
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
  const grain=kind==='walnut'||kind==='brass',stone=kind==='stone'
  for(let i=0;i<size;i++){
    const x=i%512,y=i>>9
    const cloud=grain||stone||kind==='plaster'?field(x/64,y/64,8)+.45*field(x/16,y/16,32):0
    const thread=kind==='linen'?Math.sin(x*Math.PI/2)+Math.cos(y*Math.PI/2):0
    const vein=grain||stone?Math.sin(y*.392699+cloud*5+Math.sin(x*Math.PI/128)):0
    h[i]=grain? .32*vein+.54*field(x/32,y,512)+noise[i]*.14 :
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
    return new Uint8Array(data.buffer)
  }
  return [map(0),map(1),map(2)]
}

self.onmessage=({data}:{data:{kind:string,roughness:number,relief:number}[]})=>{
  for(const {kind,roughness,relief} of data){
    const pixels=generate(kind,roughness,relief)
    self.postMessage({kind,pixels},{transfer:pixels.map(p=>p.buffer)})
  }
}
export {}
