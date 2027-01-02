import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import sharp from 'sharp'
import {detailStep, finishDemo, steps, stops} from '../src/tour/detailProgress.ts'

test('The four stops are reversible, with a single active caption at every point',()=>{
  const positions=Array.from({length:1001},(_,i)=>i/1000)
  const forward=positions.map(detailStep)
  assert.deepEqual([...new Set(forward)],steps.map((_,i)=>i))
  assert.deepEqual(stops.map(detailStep),[0,1,2,3])
  assert.deepEqual(positions.reverse().map(detailStep),forward.reverse())
})

test('The finish preview changes each surface once and unwinds to the initial bathroom',()=>{
  const base=finishDemo(0)
  assert.deepEqual(base.choices,[0,0,0,0,0,0])
  let previous=base
  const changed=[]
  for(let i=1;i<=600;i++){
    const demo=finishDemo(i/1000)
    const differences=demo.choices.flatMap((v,j)=>v===previous.choices[j]?[]:[j])
    if(differences.length)assert.deepEqual(differences,[demo.active])
    changed.push(...differences)
    previous=demo
  }
  assert.deepEqual(changed,[1,0,2,3,4,5])
  assert.deepEqual(finishDemo(0),base)
})

const readJson=name=>JSON.parse(readFileSync(new URL('../src/tour/'+name+'.json',import.meta.url)))
const layer=name=>sharp(fileURLToPath(new URL('../public/tour/detail/'+name+'.webp',import.meta.url)))
test('All finish layers fit the room and the transparent cutaway aligns with its background',async()=>{
  const {width,height}=await layer('bath0').metadata()
  for(const [name,[left,top,w,h]] of Object.entries(readJson('finishBounds'))){
    assert.ok(left>=0&&top>=0&&left+w<=100.001&&top+h<=100.001)
    for(const n of [1,2]){
      const image=await layer(name+n).metadata()
      assert.equal(image.width,Math.round(w*width/100))
      assert.equal(image.height,Math.round(h*height/100))
      assert.ok(image.hasAlpha)
    }
  }
  for(const name of ['fittings','plate','network']){
    const image=await layer(name).metadata()
    assert.equal(image.width/image.height,1.5)
    if(name!=='plate')assert.ok(image.hasAlpha)
  }
  const paths=readJson('servicePaths')
  assert.equal(paths.pipe.length,2)
  for(const name of ['pipe','supply','drain','power','alarm','air']){
    assert.ok(paths[name].length>0)
    for(const d of paths[name])assert.match(d,/^M[-.\d]+,[-.\d]+( L[-.\d]+,[-.\d]+)+$/)
  }
})
