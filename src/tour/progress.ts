export const clamp=(n:number)=>Math.max(0,Math.min(n,1))
export function ease(a:number,b:number,t:number){
  const v=clamp((t-a)/(b-a))
  return v*v*(3-2*v)
}

// Exact critically damped response to a wheel step. The solution uses
// elapsed time, so trackpads and 60/120 Hz displays follow the same curve.
export function followScroll(value:number,target:number,speed:number,ms:number,lagInScreens:number){
  const distance=target-value
  if(Math.abs(distance)<.000015)return {value:target,speed:0}
  const rate=1/(43-20*ease(.18,1.2,lagInScreens))
  const dt=Math.min(64,Math.max(0,ms))
  const velocity=speed*distance>0?speed:0
  const slope=velocity-rate*distance
  const decay=Math.exp(-rate*dt)
  const remaining=(distance-slope*dt)*decay
  if(distance*remaining<=0||Math.abs(remaining)<.000015)return {value:target,speed:0}
  return {value:target-remaining,speed:(velocity-rate*slope*dt)*decay}
}
