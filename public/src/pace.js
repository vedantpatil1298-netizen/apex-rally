// The radio clips last 1.2 s. Leave time to understand the instruction
// before braking, with a longer allowance on slippery surfaces.
export function callDistance(speed,note,mu){
  const v=Math.max(0,speed)
  const braking=Math.max(0,v*v-(note.target/3.6)**2)/(16*mu)
  return Math.min(145,Math.max(8,v*(note.grade<=3?1.78:1.55),braking+v*1.36))
}
export function nextCall(track,a,last){
  if(a.speed<1.5||a.wreck||a.finished)return -1
  // Use corner entry instead of the previous corner's exit so the second
  // call in a tight sequence can start while we round the first bend.
  for(let i=last+1;i<track.notes.length;i++){
    const n=track.notes[i],gap=n.at-a.dist
    if(gap<0)continue
    return gap<=callDistance(a.speed,n,track.cfg.mu)?i:-1
  }
  return -1
}
