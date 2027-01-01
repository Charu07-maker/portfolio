import {buildScene} from './house'
import type {View} from './platform'

const scope=self as unknown as {onmessage:(e:MessageEvent)=>void,postMessage:(s:string)=>void}
let scene:ReturnType<typeof buildScene>
let view:View
let gl:WebGL2RenderingContext|null=null
// Keep at most one earlier frame in flight. The UI coalesces scroll events
// while waiting for 'drawn', so a slow GPU never has to replay a long queue.
let previous:WebGLSync|null=null
function acknowledge(){
  if(gl&&previous){
    if(gl.clientWaitSync(previous,0,0)===gl.TIMEOUT_EXPIRED){
      self.setTimeout(acknowledge,4)
      return
    }
    gl.deleteSync(previous)
  }
  previous=gl?.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)??null
  scope.postMessage('drawn')
}
scope.onmessage=({data}:{data:{canvas?:OffscreenCanvas,view:View}|{pause:true}})=>{
  if('pause' in data){
    if(view)view.visible=false
    return
  }
  view=data.view
  if(data.canvas){
    scene=buildScene(data.canvas,()=>view)
    gl=data.canvas.getContext('webgl2')
  }
  scene.render(view.progress,view.width,view.height)
  acknowledge()
}
