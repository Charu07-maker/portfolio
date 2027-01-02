// Convert the 180° Cycles render to three rectilinear views sharing a lens.
// Run after blender/tour_lounge.py with node scripts/pack-tour-lounge.mjs.
import { mkdir } from 'node:fs/promises'
import sharp from 'sharp'

const input = process.argv[2] ?? 'output/lounge/pan-3264.png'
const output = 'public/tour/lounge'
const {data,info:{width,height}} = await sharp(input).removeAlpha().raw().toBuffer({resolveWithObject:true})
if(width !== height*2) throw new Error('Expected the 180 by 90 degree lounge render')
await mkdir(output, {recursive:true})
// Each face subtends 60 degrees. Two texels of overscan stop subpixel cracks.
const edge = 1280, pad = 2, w = edge + 2*pad, h = 2304
const focal = edge * Math.sqrt(3) / 2
const panel = Buffer.alloc(w*h*3)
for(let face=0;face<3;face++) {
  for(let x=0;x<w;x++){
    const u = (x+.5-w/2)/focal
    const lon = (face+.5)*Math.PI/3 + Math.atan(u)
    const sx = Math.min(width-1.001,Math.max(0,lon*width/Math.PI-.5))
    const x0 = Math.floor(sx), dx = sx-x0
    const horizontal = focal*Math.hypot(1,u)
    for(let y=0;y<h;y++){
      const lat = Math.atan((y+.5-1024)/horizontal)
      const sy = Math.min(height-1.001,Math.max(0,(41/180+lat/Math.PI)*width-.5))
      const y0 = Math.floor(sy), dy = sy-y0
      const pixel = 3*(x0+width*y0), below = pixel+3*width
      for(let k=0;k<3;k++){
        const a = data[pixel+k]*(1-dx)+data[pixel+k+3]*dx
        const b = data[below+k]*(1-dx)+data[below+k+3]*dx
        panel[3*(y*w+x)+k] = Math.round(a*(1-dy)+b*dy)
      }
    }
  }
  await sharp(panel,{raw:{width:w,height:h,channels:3}})
    .webp({quality:92,effort:4}).toFile(output+'/'+face+'.webp')
}
