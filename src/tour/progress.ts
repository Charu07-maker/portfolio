export const clamp=(n:number)=>Math.max(0,Math.min(n,1))
export function ease(a:number,b:number,t:number){
  const v=clamp((t-a)/(b-a))
  return v*v*(3-2*v)
}
