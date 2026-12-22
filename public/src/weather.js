// Stage time, not wall time, keeps host, predicted cars and replay in sync.
function front(t,start,end,ramp){
  const x=Math.max(0,Math.min(1,(t-start)/ramp,(end-t)/ramp))
  return x*x*(3-2*x)
}
export function rainAt(stage,time){
  const t=(time+stage*7)%76
  return front(t,6,37,7)+.62*front(t,53,66,5)
}
export function fogAt(stage,time){
  const t=(time+stage*7)%76
  return front(t,22,56,11)+.24*rainAt(stage,time)
}
export const sweepDuration=.93
