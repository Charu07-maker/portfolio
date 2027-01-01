import type {View} from './platform'

let prepared:Worker|undefined
function createWorker(){
  return new Worker(new URL('./render.worker.ts',import.meta.url),{type:'module'})
}
// Fetch and parse the renderer while React and the landing styles load.
export function prepareTour(){
  if(typeof Worker==='undefined'||!HTMLCanvasElement.prototype.transferControlToOffscreen||
    matchMedia('(prefers-reduced-motion: reduce)').matches)return
  try{
    prepared=createWorker()
    prepared.onerror=()=>{prepared?.terminate();prepared=undefined}
  }catch{ /* The standard renderer remains available. */ }
}

export function startTour(layer:HTMLElement,onReady:()=>void){
  let worker:Worker|undefined
  let scene:ReturnType<typeof import('./house').buildScene>|undefined
  let shown=false,firstDrawn=false,stopped=false,busy=false,dirty=false,started=false
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const view:View={progress:0,width:0,height:0,ratio:devicePixelRatio,reduced:motion.matches,visible:true,moving:false}
  function canvas(){
    const el=document.createElement('canvas')
    el.style.opacity='0'
    layer.replaceChildren(el)
    return el
  }
  let surface=canvas()
  let settle=0
  function ready(){
    // If the visitor already scrolled, skip the stale desk frame.
    if(!shown&&(!dirty||!view.progress||scene||firstDrawn)){
      shown=true
      surface.style.opacity='1'
      onReady()
    }
    firstDrawn=true
    busy=false
    if(dirty)draw()
  }
  function draw(){
    if(stopped||!view.visible||!view.width||!view.height)return
    if(busy){dirty=true;return}
    dirty=false
    if(worker){
      busy=true
      worker.postMessage({view})
    }else if(scene){
      scene.render(view.progress,view.width,view.height)
      ready()
    }
  }
  async function fallback(){
    worker?.terminate()
    worker=undefined
    busy=false
    const {buildScene}=await import('./house')
    if(stopped)return
    shown=false
    surface=canvas()
    scene=buildScene(surface,()=>view)
    draw()
  }
  function boot(){
    if(stopped||started||!view.width||!view.height)return
    started=true
    if(typeof Worker==='undefined'||!surface.transferControlToOffscreen){
      void fallback()
      return
    }
    try{
      worker=prepared??createWorker()
      prepared=undefined
      worker.onerror=()=>{if(!stopped)void fallback()}
      worker.onmessage=ready
      const offscreen=surface.transferControlToOffscreen()
      busy=true
      worker.postMessage({canvas:offscreen,view},[offscreen])
    }catch{void fallback()}
  }
  let inViewport=true
  const visibility=()=>{
    const visible=inViewport&&!document.hidden
    if(visible===view.visible)return
    view.visible=visible
    if(visible)draw()
    else worker?.postMessage({pause:true})
  }
  document.addEventListener('visibilitychange',visibility)
  const observer=new IntersectionObserver(([entry])=>{
    inViewport=entry.isIntersecting
    visibility()
  })
  observer.observe(layer)
  return {
    render(progress:number,width:number,height:number){
      const moving=progress!==view.progress&&progress>0&&!motion.matches
      clearTimeout(settle)
      Object.assign(view,{progress,width,height,ratio:devicePixelRatio,reduced:motion.matches,moving})
      // Decide when to refine on the UI thread. A slow GPU must never cause a
      // full-quality redraw between two queued scroll events.
      if(moving)settle=window.setTimeout(()=>{
        view.moving=false
        draw()
      },progress>=.19&&progress<.28?650:progress>=.28?420:220)
      if(!started)boot()
      else draw()
    },
    dispose(){
      stopped=true
      clearTimeout(settle)
      observer.disconnect()
      document.removeEventListener('visibilitychange',visibility)
      worker?.terminate()
      scene?.dispose()
    }
  }
}
