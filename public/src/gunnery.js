// The roof camera and the muzzle share a single sight line.
export function sight(a,aim){
  const yaw=a.heading+aim.yaw,p=aim.pitch
  return {x:a.x,y:a.y+a.jumpHeight+1.65,z:a.z,
    dx:Math.sin(yaw)*Math.cos(p),dy:Math.sin(p),dz:-Math.cos(yaw)*Math.cos(p)}
}

// Intersect the actual line with a car-sized box in its local coordinates.
function entry(ray,b,limit){
  const c=Math.cos(b.heading),s=Math.sin(b.heading),x=ray.x-b.x,z=ray.z-b.z
  let lo=0,hi=limit
  function slab(o,d,r){
    if(Math.abs(d)<1e-8)return Math.abs(o)<=r
    const u=(-r-o)/d,v=(r-o)/d
    lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v))
    return lo<=hi
  }
  return slab(x*c+z*s,ray.dx*c+ray.dz*s,.91)&&
    slab(x*s-z*c,ray.dx*s-ray.dz*c,2.05)&&
    slab(ray.y-b.y-b.jumpHeight-.75,ray.dy,.7)?lo:Infinity
}

function ground(track,ray,dist,range,spacing){
  if(!track)return null
  const p={}
  for(let t=Math.min(spacing,range);;t=Math.min(t+spacing,range)){
    const x=ray.x+t*ray.dx,z=ray.z+t*ray.dz
    track.at(dist,p)
    dist+=(x-p.x)*p.sin-(z-p.z)*p.cos
    track.at(dist,p)
    const lane=(x-p.x)*p.cos+(z-p.z)*p.sin
    if(ray.y+t*ray.dy<=p.y+p.bank*lane)return {dist,lane,t}
    if(t===range)return null
  }
}

export function minePoint(track,a,aim){
  const hit=ground(track,sight(a,aim),a.dist,16,.1)
  return hit&&hit.t>=2&&hit.dist>=0&&hit.dist<track.length&&Math.abs(hit.lane)<track.half?hit:null
}

function trace(track,field,a,ray,length,strike){
  const road=ground(track,ray,a.dist,length,1)
  let distance=road?.t??length,target
  for(const b of field){
    if(b===a||b.finished||b.crashLeft||b.wreck)continue
    const d=entry(ray,b,distance)
    if(d<distance){target=b;distance=d}
  }
  if(target)strike(target,a)
  return {distance,stop:!!(road||target)}
}

export function fireManual(track,field,a,strike,dt){
  if(a.manual&&(a.fire||a.machineGun)){
    const ray=sight(a,{yaw:a.aimYaw,pitch:a.aimPitch})
    if(a.fire){
      a.missile=2
      a.mx=ray.x;a.my=ray.y;a.mz=ray.z
      a.vx=ray.dx;a.vy=ray.dy;a.vz=ray.dz
      a.rocketWait=.5
    }
    if(a.machineGun){
      const {distance}=trace(track,field,a,ray,90,strike)
      a.gunX=ray.x+distance*ray.dx
      a.gunY=ray.y+distance*ray.dy
      a.gunZ=ray.z+distance*ray.dz
    }
  }
  if(a.missile){
    const ray={x:a.mx,y:a.my,z:a.mz,dx:a.vx,dy:a.vy,dz:a.vz}
    const {distance,stop}=trace(track,field,a,ray,95*dt,strike)
    a.mx+=distance*a.vx;a.my+=distance*a.vy;a.mz+=distance*a.vz
    a.missile=stop?0:Math.max(0,a.missile-dt)
  }
}
