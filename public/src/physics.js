// The server and browser use this same deterministic, fixed-step model.
// Positive heading turns right from -Z. Distance follows the course centreline.
import {stages,cars,clamp} from './data.js'
export const DT=0.01
const {sin,cos,atan,abs,min,max,sign,tanh,sqrt,PI}=Math
const mix=(a,b,t)=>a+(b-a)*t
const approach=(x,target,rate)=>x+(target-x)*min(1,rate*DT)
const wrap=x=>x-2*PI*Math.round(x/(2*PI))

export function makeTrack(stageId) {
  const cfg=stages[stageId]
  const start=-160, end=cfg.length+260
  const rows=[], notes=[]
  let s=0
  for (const [straight,len,degrees] of cfg.route){
    s+=straight
    const turn=degrees*PI/180
    const radius=len/abs(turn)
    const grade=radius<47?1:radius<60?2:radius<77?3:radius<98?4:radius<130?5:6
    notes.push({at:s,end:s+len,turn,grade,dir:turn>0?1:-1,radius,
      target:Math.round(sqrt(8.7*cfg.mu*radius)*3.6)})
    s+=len
  }
  // Piecewise circular arcs with eased entry/exit curvature.
  const height=d=>cfg.rise*(3.65*sin(d*.012+stageId)+1.18*sin(d*.028-.6)+
    .39*sin(d*.058+1.7)+.13*sin(d*.095+.7)+3.8*sin(d*.006))
  let x=0,z=-start,h=0,idx=0
  for(let m=start;m<=end;m++){
    let k=0
    const note=notes[idx]
    if(note && m>=note.at){
      const t=(m+.5-note.at)/(note.end-note.at)
      k=note.turn/(note.end-note.at)*min(1,t*6,(1-t)*6)*1.2
      if(m>=note.end-1)idx++
    }
    const g=(height(m+1)-height(m-1))*.5
    rows.push({x,z,y:height(m),h,k,g,bank:-k*2.35,sin:sin(h),cos:cos(h)})
    x+=sin(h+k*.5);z-=cos(h+k*.5);h+=k
  }
  // The verges taper into the timing gates and the outside of signed bends.
  // Store half-widths per metre to keep collision queries constant-time.
  const bounds=[new Float32Array(rows.length),new Float32Array(rows.length)]
  const splits=[Math.round(cfg.length/3),Math.round(cfg.length*2/3),cfg.length]
  for(let i=0;i<rows.length;i++){
    const d=i+start
    const gate=clamp(Math.min((d-27)*.105,(cfg.length-26-d)*.105),0,2.25)
    for(let side=0;side<2;side++){
      const rail=cfg.id===1?.15:2.25
      bounds[side][i]=cfg.width/2+Math.min(rail,gate)
    }
  }
  function taper(side,from,to,clearance){
    const wall=bounds[side===1?1:0]
    for(let i=Math.max(start,from-18);i<Math.min(to+18,end);i++){
      wall[i-start]=Math.min(wall[i-start],cfg.width/2+clearance+Math.max(0,from-i,i-to)*.142)
    }
  }
  for(const n of notes)taper(-n.dir,n.at,n.at+(n.grade<5?35:21),.08)
  for(const d of [...splits,cfg.length-500,cfg.length-200,cfg.length-100])taper(1,d-3,d+3,.05)
  const track={
    cfg,length:cfg.length,notes,rows,start,end,half:cfg.width/2,
    splits,
    at(dist,o={}){
      const f=clamp(dist-start,0,rows.length-1.000001),i=f|0,t=f-i,a=rows[i],b=rows[i+1]
      o.x=mix(a.x,b.x,t);o.y=mix(a.y,b.y,t);o.z=mix(a.z,b.z,t)
      o.h=mix(a.h,b.h,t);o.k=mix(a.k,b.k,t);o.g=mix(a.g,b.g,t);o.bank=mix(a.bank,b.bank,t)
      o.sin=mix(a.sin,b.sin,t);o.cos=mix(a.cos,b.cos,t)
      return o
    },
    // Point at lateral distance r from centre, including road crossfall.
    point(dist,r=0,dy=0,o={}){
      this.at(dist,o)
      o.x+=r*o.cos;o.z+=r*o.sin;o.y+=o.bank*r+dy
      return o
    },
    wall(side,dist=0){
      const f=clamp(dist-start,0,rows.length-1.000001),i=f|0
      const b=bounds[side>0?1:0]
      return mix(b[i],b[i+1],f-i)
    }
  }
  return track
}

const road={}
function position(track,a) {
  track.point(a.dist,a.offset,0,road)
  a.x=road.x;a.y=road.y;a.z=road.z
  a.pitch=atan(road.g)+a.bodyPitch
  a.roll=road.bank+a.bodyRoll
}
export function spawn(track,carId=0,slot=0){
  // Time-trial groups use parallel ghost start lanes, so all clocks start at the same line.
  const a={car:carId,dist:0,offset:slot?(slot%2?-1:1)*(1.85+Math.floor((slot-1)/2)*1.06):0,
    x:0,y:0,z:0,speed:0,side:0,heading:0,yaw:0,steer:0,rpm:930,gear:1,shift:0,
    brake:0,throttle:0,handPressure:0,skid:0,offroad:0,impact:0,hits:0,bodyPitch:0,bodyRoll:0,
    pitch:0,roll:0,heave:0,vertical:0,penalty:0,finished:0,time:0,resetWait:0,stopped:0}
  position(track,a)
  return a
}
function recover(track,a) {
  const time=a.time,penalty=a.penalty,dist=max(0,a.dist),hits=a.hits
  Object.assign(a,spawn(track,a.car))
  a.dist=dist;a.time=time;a.penalty=penalty+2;a.hits=hits;a.resetWait=1
  position(track,a);a.heading=road.h
}
export function step(track,a,input) {
  if(a.finished)return
  a.time+=DT
  a.resetWait=max(0,a.resetWait-DT)
  if(input.reset && !a.resetWait){recover(track,a);return}
  const spec=cars[a.car]
  track.at(a.dist,road)
  const v=abs(a.speed), rev=a.speed<-.1, dir=rev?-1:1
  const assist=input.assist!==false
  // Rear tyre grip returns progressively after the lever is released.
  a.handPressure=approach(a.handPressure,input.handbrake?1:0,input.handbrake?16:5)
  const hand=a.handPressure
  const gas=clamp(input.gas||0,0,1),pedal=clamp(input.brake||0,0,1)
  const raw=clamp(input.steer||0,-1,1)
  const edge=abs(a.offset)-track.half
  a.offroad=clamp((edge+.86)/1.65,0,1)
  const loose=a.offroad
  const mu=track.cfg.mu*spec.grip*(1-.41*loose)
  const g=9.81*mu
  const angle=wrap(a.heading-road.h)
  // Holding brake at rest engages reverse, with a short neutral zone while braking.
  if(v<.55 && pedal>.25 && !gas) a.stopped+=DT
  else if(!pedal || gas) a.stopped=0
  if(pedal>.25 && !gas && (a.stopped>.24 || (rev && a.gear===-1)))a.gear=-1
  if(gas>.05 || (!pedal && a.speed>-.05))a.gear=max(1,a.gear)
  const reversing=a.gear===-1
  const throttle=reversing?pedal:gas
  a.throttle=approach(a.throttle,throttle,throttle>a.throttle?13:21)
  a.brake=reversing?gas:pedal
  const top=spec.top/3.6
  const gearLimit=gear=>top*(.138+.862*gear/spec.gears)
  a.shift=max(0,a.shift-DT)
  if(!reversing && !a.shift) {
    if(v>gearLimit(a.gear)*.977 && a.gear<spec.gears){a.gear++;a.shift=.14}
    else if(a.gear>1 && v<gearLimit(a.gear-1)*.78){a.gear--;a.shift=.075}
  }
  const rpm=clamp(900+v/(reversing?12:gearLimit(a.gear))*6700+420*a.throttle+hand*a.throttle*1200,900,7800)
  a.rpm=approach(a.rpm,rpm,16)
  // Longitudinal tyre force capped by grip and available engine power.
  const driveForce=min(spec.accel*(reversing?.64:1),spec.power*668/(spec.mass*max(v,1)))
  let engine=(reversing?-1:1)*min(g*.92,driveForce)*a.throttle*(a.shift>.06?.23:1)
  if((reversing && a.speed<-10) || (!reversing && a.speed>top)) engine=0
  const drag=(.30+.00085*v*v+loose*(1.3+v*.191)+(.38+v*.019)*(1-a.throttle))
  const braking=clamp(a.brake+hand*.56+(gas && a.speed<-.3?1:0),0,1)*g*1.05
  // Speed-sensitive rack with faster unwind for keyboard taps.
  const slip=abs(a.side)/max(5,v)
  const slide=clamp((slip-.08)/.22,0,1)
  const lock=(.515/(1+v*v*.0085)+.047)*(1+.38*max(hand,slide))*(assist?1:1.14)
  const steerTarget=raw*lock
  const unwinding=steerTarget*a.steer<=0 || abs(steerTarget)<abs(a.steer)
  a.steer=approach(a.steer,steerTarget,unwinding?13:8)
  const l=spec.wheelbase,front=l*.47,rear=l-front
  const transfer=clamp((braking-engine)*.013,-.075,.115)
  const frontLimit=g*(.53+transfer)*(1-.21*a.brake)*(spec.drive==='FWD'?1-.145*a.throttle:1)
  const rearLimit=g*(.47-transfer)*(1-.64*hand)*(spec.drive==='RWD'?1-.18*a.throttle:1)
  const sf=a.steer*dir-atan((a.side+front*a.yaw)/max(4,v))
  const sr=-atan((a.side-rear*a.yaw)/max(4,v))
  const ff=frontLimit*tanh(sf*10.9),fr=rearLimit*tanh(sr*12.8)
  const lateral=ff+fr-9.81*road.bank
  // Yaw moment and stability control. Loosening the rear axle lets the car rotate.
  const safeYaw=(1.08+.60*hand)*g/max(5,v)
  const desired=clamp(a.steer*a.speed/l,-safeYaw,safeYaw)
  // During a slide, taper the stability assist. Opposite lock can still
  // arrest rotation even when both axles are near the traction limit.
  const damping=(assist?4.8:2.7)*spec.balance*(1-.66*max(hand,slide))
  const countersteer=clamp(-a.steer/lock*sign(a.yaw),0,1)
  const catchTorque=(assist?5:3.5)*slide*countersteer*a.yaw
  const yawAcc=(ff*front-fr*rear)/1.48+damping*(desired-a.yaw)+hand*a.steer*1.7-catchTorque
  a.yaw=clamp(a.yaw+yawAcc*DT,-1.85,1.85)
  let side=a.side+(lateral-a.yaw*a.speed)*DT
  const low=clamp((8-v)/4,0,1)
  a.yaw=mix(a.yaw,desired,low*.22)
  side=mix(side,rear*a.yaw,low*.36)
  if(v<.25 && !gas && !pedal){a.yaw=0;side=0}
  // Bleed off excessive slip as a force over time. Clipping lateral velocity
  // here would instantly change the direction of travel on handbrake release.
  const slipLimit=max(.45,v*((assist?.25:.32)+.15*hand))
  a.side=side-sign(side)*max(0,abs(side)-slipLimit)*.035
  const slope=road.g*cos(angle)+road.bank*sin(angle)
  const ax=engine-9.81*slope+a.side*a.yaw-abs(ff*sin(a.steer))*dir
  let speed=a.speed+ax*DT
  speed=sign(speed)*max(0,abs(speed)-(drag+braking)*DT)
  if(!gas && !pedal && v<.15)speed=0
  a.speed=clamp(speed,-10.5,top+.18)
  a.heading+=a.yaw*DT
  const d=angle+a.yaw*DT*.5
  const ds=(speed*cos(d)-a.side*sin(d))*DT/max(.65,1-road.k*a.offset)
  const outSpeed=speed*sin(d)+a.side*cos(d)
  a.dist+=ds
  a.offset+=outSpeed*DT
  // Reflect the outward component at the barrier while preserving body heading.
  const sideSign=sign(a.offset), limit=track.wall(sideSign,a.dist)
  a.impact=max(0,a.impact-2.8*DT)
  if(abs(a.offset)>limit){
    const hit=max(0,outSpeed*sideSign)
    if(hit>1.4 && !a.impact)a.hits++
    a.offset=sideSign*(limit-.04)
    const impulse=sideSign*hit*1.14
    a.speed=(a.speed-impulse*sin(d))*max(.55,1-hit*.028)
    a.side-=impulse*cos(d)
    a.yaw=clamp(a.yaw-sideSign*min(.48,hit*.055),-1.85,1.85)
    a.impact=max(a.impact,min(1,hit*.12))
  }
  if(a.dist<-13){a.dist=-13;a.speed=0;a.side=0}
  a.skid=approach(a.skid,clamp((max(abs(sr),abs(sf))-.057)*4+.65*hand+.31*a.brake,0,1)*clamp(v/7,0,1),9)
  a.bodyPitch=approach(a.bodyPitch,clamp((engine-braking*dir-drag*dir)*.004,-.051,.047),7)
  a.bodyRoll=approach(a.bodyRoll,lateral*.006,7.2)
  const rough=(track.cfg.id===1?.0013:.005)+.017*loose
  const bump=rough*(sin(a.dist*1.81)+sin(a.dist*3.07)+sin(a.dist*.58))*min(1,v/14)
  a.vertical+=((bump-a.heave)*245-a.vertical*16)*DT
  a.heave+=a.vertical*DT
  if(a.dist>=track.length){
    a.time-=DT*(a.dist-track.length)/max(ds,1e-9)
    a.dist=track.length;a.finished=1
  }
  position(track,a)
}
