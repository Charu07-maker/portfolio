import {buildScene} from './house'
import type {View} from './platform'

const scope=self as unknown as {onmessage:(e:MessageEvent)=>void,postMessage:(s:string)=>void}
let scene:ReturnType<typeof buildScene>
let view:View
scope.onmessage=({data}:{data:{canvas?:OffscreenCanvas,view:View}|{pause:true}})=>{
  if('pause' in data){
    view.visible=false
    return
  }
  view=data.view
  if(data.canvas){
    scene=buildScene(data.canvas,()=>view)
  }
  scene.render(view.progress,view.width,view.height)
  scope.postMessage('drawn')
}
