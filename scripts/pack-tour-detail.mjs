// After running blender/tour_detail.py for the room, cutaway and model:
// node scripts/pack-tour-detail.mjs
import sharp from 'sharp'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
const input='output/tour-detail/'
const output='public/tour/detail/'
mkdirSync(output,{recursive:true})
sharp.concurrency(2)
const tasks=process.argv.slice(2)
const run=name=>!tasks.length||tasks.includes(name)
async function photo(name,quality=89){
  await sharp(input+name+'.png').webp({quality,effort:5}).toFile(output+name+'.webp')
}
if(run('bath')){
  await photo('bath0',91)
  const {data:mask,info:{width,height}}=await sharp(input+'bath3.png').greyscale().raw().toBuffer({resolveWithObject:true})
  const layers={}
  for(const [index,name] of ['wall','floor','vanity','basin','tap'].entries()){
    if(name==='basin'){
      // Both profiles share a region, so changing shapes never moves the drain.
      const left=Math.floor(width*.53),top=Math.floor(height*.51)
      const w=Math.ceil(width*.2),h=Math.ceil(height*.12)
      layers[name]=[left/width,top/height,w/width,h/height].map(n=>Number((n*100).toFixed(5)))
      for(const n of [1,2]){
        await sharp(input+'vessel'+n+'.png').extract({left,top,width:w,height:h})
          .webp({quality:93}).toFile(output+name+n+'.webp')
      }
      continue
    }
    const alpha=Buffer.alloc(width*height)
    let x=width,y=height,right=0,bottom=0
    for(let i=0;i<mask.length;i++){
      if(Math.abs(mask[i]-(index+1)*255/6)>6)continue
      const col=i%width,row=Math.floor(i/width)
      x=Math.min(x,col);y=Math.min(y,row);right=Math.max(right,col);bottom=Math.max(bottom,row)
      alpha[i]=255
    }
    if(right<=x||bottom<=y)throw Error('No pixels found for '+name)
    const rect={left:x,top:y,width:right-x+1,height:bottom-y+1}
    layers[name]=[x/width,y/height,rect.width/width,rect.height/height].map(n=>Number((n*100).toFixed(5)))
    const matte=await sharp(alpha,{raw:{width,height,channels:1}}).extract(rect).blur(.55).greyscale().raw().toBuffer()
    for(const n of [1,2]){
      const src=await sharp(input+'bath'+n+'.png').extract(rect).removeAlpha().raw().toBuffer()
      await sharp(src,{raw:{width:rect.width,height:rect.height,channels:3}})
        .joinChannel(matte,{raw:{width:rect.width,height:rect.height,channels:1}})
        .webp({quality:88,alphaQuality:94}).toFile(output+name+n+'.webp')
    }
  }
  writeFileSync('src/tour/finishBounds.json',JSON.stringify(layers,null,2)+'\n')
}
if(run('chips')){
  for(const id of ['travertine','grey_stone','terracotta_tile','teak_wood','dark_wood']){
    await sharp('public/specs/textures/'+id+'-800.jpg').resize(128).webp({quality:87}).toFile(output+id+'.webp')
  }
}
if(run('pipe')){
  await photo('plate')
  await photo('fittings',93)
}
if(run('home'))await photo('network',92)
if(run('routes')){
  const routes={}
  for(const name of ['pipe','supply','drain','power','alarm','air']){
    const paths=JSON.parse(readFileSync(input+name+'.json','utf8'))
    routes[name]=paths.map(points=>'M'+points.map(pair=>pair.join(',')).join(' L'))
  }
  writeFileSync('src/tour/servicePaths.json',JSON.stringify(routes,null,2)+'\n')
}
