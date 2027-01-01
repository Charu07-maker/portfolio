/** The same scene runs in a module worker or on the main thread. */
export function drawingSurface(){
  return typeof document==='undefined'
    ? new OffscreenCanvas(1,1)
    : document.createElement('canvas')
}
export type View={progress:number,width:number,height:number,ratio:number,reduced:boolean,visible:boolean,moving:boolean}

export function drawingContext(surface:HTMLCanvasElement|OffscreenCanvas){
  const context=surface.getContext('2d')
  if(!context||!('fillRect' in context))throw new Error('Canvas 2D is unavailable')
  return context
}
