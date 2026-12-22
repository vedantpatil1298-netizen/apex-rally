// The server and browser use this same deterministic, fixed-step model.
// Positive heading turns right from -Z. Distance follows the course centreline.
import {rainAt,sweepDuration} from './weather.js'
import {specFor} from './tuning.js'
import {stages,clamp} from './data.js'
import {battleState,updatePowers,collectBattery} from './battle.js'
export const DT=0.01
export const CRASH_SECONDS=5.4
const {sin,cos,atan,abs,min,max,sign,tanh,sqrt,PI}=Math
const mix=(a,b,t)=>a+(b-a)*t
const approach=(x,target,rate)=>x+(target-x)*min(1,rate*DT)
const wrap=x=>x-2*PI*Math.round(x/(2*PI))
const gravity=9.81
// The crests sit on straights with room for the approach and landing.
const jumpCrests=[
  [62,426,984,1468],
  [74,344,1248,1738],
  [78,780,1352,1812],
  [52,692,1160,1736],
  [78,510,1138,1398],
  [88,488,1044,1930],
  [56,650,1124,1508,2068]
]
const jumpRun=10

export function makeTrack(stageId,battle=false) {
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
  const jumps=jumpCrests[stageId]
  const elevation=d=>cfg.rise*(3.65*sin(d*.012+stageId)+1.18*sin(d*.028-.6)+
    .39*sin(d*.058+1.7)+.13*sin(d*.095+.7)+3.8*sin(d*.006))
  const height=d=>{
    const base=elevation(d)
    for(const crest of jumps){
      const delta=abs(d-crest)
      if(delta<jumpRun)return base+.22*(1+cos(PI*delta/jumpRun))
    }
    return base
  }
  let x=0,z=-start,h=0,idx=0
  let previous=height(start-1),y=height(start)
  for(let m=start;m<=end;m++){
    let k=0
    const note=notes[idx]
    if(note && m>=note.at){
      const t=(m+.5-note.at)/(note.end-note.at)
      k=note.turn/(note.end-note.at)*min(1,t*6,(1-t)*6)*1.2
      if(m>=note.end-1)idx++
    }
    const next=height(m+1),g=(next-previous)*.5
    const crown=jumps.some(d=>abs(m-d)<jumpRun)?max(0,2*y-previous-next):0
    rows.push({x,z,y,h,k,g,crown,bank:-k*2.35,sin:sin(h),cos:cos(h)})
    previous=y;y=next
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
      const rail=cfg.surface==='Tarmac'?.15:2.25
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
    cfg,battle,length:cfg.length,notes,rows,start,end,half:cfg.width/2,
    splits,jumps,
    at(dist,o={}){
      const f=clamp(dist-start,0,rows.length-1.000001),i=f|0,t=f-i,a=rows[i],b=rows[i+1]
      o.x=mix(a.x,b.x,t);o.z=mix(a.z,b.z,t)
      // Cubic heights give the wheels a continuous tangent over each crest.
      const rise=b.y-a.y
      o.y=mix(a.y,b.y,t)+t*(1-t)*mix(a.g-rise,rise-b.g,t)
      o.crown=mix(a.crown,b.crown,t)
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
  // Index by road metre so all drivers encounter the same hazards in O(1).
  track.hazards=[]
  track.atMetre=[]
  for(let i=0,d=33;d<track.length-25;i++,d+=47+((i*17+stageId*11)%37)){
    if(jumps.some(j=>abs(j-d)<19)||splits.some(j=>abs(j-d)<12))continue
    const rock=i%2===1,side=(i+stageId*2)%4<2?1:-1
    const bend=notes.find(n=>d>=n.at-12&&d<n.end+22)
    const lane=rock&&bend?bend.dir:side
    const h={rock,d,x:lane*(rock?(bend?track.half-.93:2.55+(i%3)*.31):.9+(i%3)*.6),w:rock?.43:1.95,r:rock?.5:3.15}
    track.hazards.push(h)
    for(let k=d-6;k<=d+6;k++)track.atMetre[k]=h
  }
  return track
}

const road={}
function position(track,a) {
  track.point(a.dist,a.offset,0,road)
  a.x=road.x;a.y=road.y;a.z=road.z
  if(!a.jumpHeight)a.jumpPitch=atan(road.g)
  a.pitch=a.jumpPitch+a.bodyPitch
  a.roll=road.bank+a.bodyRoll
}
export function spawn(track,carId=0,slot=0,withPowers=track.battle,build=0){
  // Two lanes with enough room for the longest car in each starting row.
  const row=slot?min(2,Math.floor((slot-1)/2)):0
  const a={build,car:carId,dist:row?-5.6*row:0,offset:slot?(slot%2?-1.85:1.85):0,
    x:0,y:0,z:0,speed:0,side:0,heading:0,yaw:0,steer:0,rpm:930,gear:1,shift:0,
    brake:0,throttle:0,handPressure:0,skid:0,offroad:0,impact:0,impactSpeed:0,hits:0,crashLeft:0,checkpoint:0,bodyPitch:0,bodyRoll:0,pitchRate:0,rollRate:0,
    mud:0,wipe:-1,wet:0,stone:0,spin:0,tumble:0,launch:0,jumpHeight:0,jumpVelocity:0,jumpPitch:0,landing:0,
    pitch:0,roll:0,heave:0,vertical:0,penalty:0,finished:0,time:0,resetWait:0,stopped:0}
  if(withPowers)Object.assign(a,battleState(slot||1))
  position(track,a)
  return a
}
function recover(track,a,crashed=false) {
  const {time,penalty,hits,checkpoint,mud,wipe}=a
  const dist=crashed?checkpoint:max(0,a.dist)
  // Manual recovery must not restore armor or clear pending attacks.
  Object.assign(a,spawn(track,a.car,0,false,a.build))
  if(a.nitro!==undefined)a.nitro=0
  a.checkpoint=checkpoint;a.mud=mud;a.wipe=wipe
  a.dist=dist;a.time=time;a.penalty=penalty+(crashed?0:2);a.hits=hits;a.resetWait=1
  position(track,a);a.heading=road.h
}

// Only the component of velocity lost into the obstacle counts. A fast
// scrape or a small bump from behind should never send a driver back.
function hardHit(a,deltaV){
  const speed=Math.hypot(a.speed,a.side)*3.6
  if(deltaV<16 || speed<70 || a.crashLeft)return
  // Convert part of the impact energy into a launch and angular momentum.
  a.launch=min(6.4,deltaV*.207)
  a.spin=(sign(a.offset)||sign(a.side)||1)*min(5.8,deltaV*.14)
  a.crashLeft=CRASH_SECONDS
  a.impactSpeed=speed
  a.resetWait=CRASH_SECONDS
  if(a.nitro!==undefined)a.machineGun=a.nitro=a.fire=0
}

function impact(a,closingSpeed){
  if(closingSpeed>1.4 && !a.impact){
    a.hits++
    a.impactSpeed=Math.hypot(a.speed,a.side)*3.6
  }
  a.impact=max(a.impact,min(1,closingSpeed*.12))
}

function flight(track,a,worldY,ds){
  // Integrate in world space, then compare with the actual sloping landing.
  track.point(a.dist,a.offset,0,road)
  const roadSpeed=road.g*ds/DT
  const altitude=worldY+(a.jumpVelocity-gravity*DT*.5)*DT-road.y
  a.jumpVelocity-=gravity*DT
  if(altitude<=0){
    const closing=max(0,roadSpeed-a.jumpVelocity)
    a.landing=clamp(closing/8,0,1)
    a.vertical-=1.35*a.landing
    a.jumpHeight=a.jumpVelocity=0
    return
  }
  a.jumpHeight=altitude
  const trajectory=atan(a.jumpVelocity/max(5,abs(a.speed)))
  a.jumpPitch=approach(a.jumpPitch,trajectory,6)
  if(a.jumpVelocity<roadSpeed){
    const blend=clamp(altitude/.86,0,1)
    a.jumpPitch=mix(atan(road.g),a.jumpPitch,blend*blend*(3-2*blend))
  }
}

export function step(track,a,input) {
  if(a.finished)return
  a.time+=DT
  a.resetWait=max(0,a.resetWait-DT)
  a.landing=max(0,a.landing-DT*3)
  a.impact=max(0,a.impact-2.8*DT)
  const withPowers=a.nitro!==undefined
  // The host and local prediction advance the same crash clock. Other
  // racers continue normally while the driver watches or skips playback.
  if(a.crashLeft){
    if(withPowers)updatePowers(track,a,{},DT)
    a.crashLeft=max(0,a.crashLeft-DT)
    const age=CRASH_SECONDS-a.crashLeft
    if(a.launch){
      const ground=track.at(a.dist,road)
      const direction=a.heading-ground.h
      const ds=clamp(a.speed*cos(direction)-a.side*sin(direction),-8,8)*DT
      const height=a.y+a.jumpHeight
      a.dist=clamp(a.dist+ds,-13,track.length-.001)
      const lateral=clamp(a.speed*sin(direction)+a.side*cos(direction),-5,5)
      a.offset+=lateral*DT
      const bound=track.wall(sign(a.offset),a.dist)
      a.offset=clamp(a.offset,-bound,bound)
      a.heading+=a.yaw*DT
      a.yaw*=.986
      a.speed*=.976;a.side*=.976
      a.jumpVelocity=age<=DT*1.01?a.launch:a.jumpVelocity-gravity*DT
      a.jumpHeight=height+a.jumpVelocity*DT-track.point(a.dist,a.offset,0,road).y
      a.tumble+=a.spin*DT
      a.jumpPitch=atan(road.g)-a.jumpVelocity*.056
      if(a.jumpHeight<=0){
        a.jumpHeight=0;a.landing=1
        a.launch=0;a.jumpVelocity=0
        a.spin=0
      }
    }else{
      a.speed=a.side=a.yaw=0
      a.tumble=approach(a.tumble,Math.round(a.tumble/PI)*PI,16)
    }
    a.pitchRate=a.rollRate=0
    a.bodyPitch*=.9;a.bodyRoll*=.9
    a.throttle=0;a.rpm=930
    if(a.crashLeft<1e-6 || input.reset)recover(track,a,true)
    else {position(track,a);a.roll+=a.tumble}
    return
  }
  if(withPowers && !updatePowers(track,a,input,DT)){
    a.jumpHeight=a.jumpVelocity=0
    position(track,a)
    return
  }
  if(input.reset && !a.resetWait){recover(track,a);return}
  const spec=specFor(a.car,a.build)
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
  const angle=wrap(a.heading-road.h)
  const worldY=road.y+road.bank*a.offset+a.jumpHeight
  // A tyre loses contact when the road curves down faster than gravity.
  const along=a.speed*cos(angle)-a.side*sin(angle)
  const takeoff=!a.jumpHeight && along*along*road.crown>gravity
  const airborne=takeoff || a.jumpHeight>0
  if(takeoff){
    a.jumpVelocity=along*road.g
    a.jumpPitch=atan(road.g)
  }
  const surface=track.cfg.surface
  const matched=spec.springs===(surface==='Snow'?2:surface==='Tarmac'?3:1)
  // The splash timestamp drives the brief tyre spray independently of
  // the persistent stain. A new splash after a sweep must remain dirty.
  if(input.wipe&&a.time-a.wipe>=sweepDuration)a.wipe=a.time
  if(a.mud&&a.mud<=a.wipe&&a.time-a.wipe>=sweepDuration*.5)a.mud=0
  a.stone=max(0,a.stone-DT)
  const obstacle=track.atMetre?.[Math.floor(a.dist)]
  const wet=!!(obstacle&&!obstacle.rock&&!airborne&&
    ((a.dist-obstacle.d)/obstacle.r)**2+(max(0,abs(a.offset-obstacle.x)-.78)/obstacle.w)**2<1)
  if(wet&&!a.wet&&v>3)a.mud=a.time
  a.wet=wet?1:0
  const mu=(1-.06*rainAt(track.cfg.id??0,a.time))*(wet?.83:1)*track.cfg.mu*spec.grip*(matched?1.055:1)*(1-.41*loose)*(a.gripTime>0?1.22:1)
  const g=airborne?0:gravity*mu
  // Holding brake at rest engages reverse, with a short neutral zone while braking.
  if(v<.55 && pedal>.25 && !gas) a.stopped+=DT
  else if(!pedal || gas) a.stopped=0
  if(pedal>.25 && !gas && (a.stopped>.24 || (rev && a.gear===-1)))a.gear=-1
  if(gas>.05 || (!pedal && a.speed>-.05))a.gear=max(1,a.gear)
  const reversing=a.gear===-1
  const boosting=a.nitro>0 && !reversing && !pedal
  const throttle=reversing?pedal:boosting?1:gas
  a.throttle=approach(a.throttle,throttle,throttle>a.throttle?13:21)
  a.brake=reversing?gas:pedal
  const top=spec.top/3.6
  const gearLimit=gear=>top*(.138+.862*gear/spec.gears)
  a.shift=max(0,a.shift-DT)
  if(!reversing && !a.shift) {
    if(v>gearLimit(a.gear)*.977 && a.gear<spec.gears){a.gear++;a.shift=spec.shiftTime}
    else if(a.gear>1 && v<gearLimit(a.gear-1)*.78){a.gear--;a.shift=.075}
  }
  const rpm=clamp(900+v/(reversing?12:gearLimit(a.gear))*6700+420*a.throttle+hand*a.throttle*1200,900,7800)
  a.rpm=approach(a.rpm,rpm,16)
  // Longitudinal tyre force capped by grip and available engine power.
  // Short first gear puts AWD launches near the traction limit. Above
  // second gear the power-to-weight ratio dominates the run to top speed.
  const launch=clamp((26-v)/12,0,1)*(spec.drive==='AWD'?.36:.17)
  const driveForce=min(spec.accel*(reversing?.64:1+launch),spec.power*730/(spec.mass*max(v,1)))
  let engine=(reversing?-1:1)*min(g*.92,driveForce)*a.throttle*(a.shift>.06?.23:1)
  if(boosting && !airborne)engine+=6*min(1,a.nitro*3)
  if((reversing && a.speed<-10) || (!reversing && a.speed>top+(boosting?11:0))) engine=0
  const drag=(wet?v*.072:0)+.00085*v*v+(airborne?0:.30+loose*(1.3+v*.191)+(.38+v*.019)*(1-a.throttle))
  const braking=clamp(a.brake+hand*.56+(gas && a.speed<-.3?1:0),0,1)*g*1.05*spec.brakeGain
  // Speed-sensitive rack with faster unwind for keyboard taps.
  const slip=abs(a.side)/max(5,v)
  const slide=clamp((slip-.08)/.22,0,1)
  const lock=(.515/(1+v*v*.0085)+.047)*(1+.38*max(hand,slide))*(assist?1:1.14)
  const steerTarget=raw*lock
  const unwinding=steerTarget*a.steer<=0 || abs(steerTarget)<abs(a.steer)
  a.steer=approach(a.steer,steerTarget,unwinding?13:8)
  const l=spec.wheelbase,front=l*.47,rear=l-front
  // Blend immediate load transfer with the suspension's delayed response.
  const transfer=clamp((braking-engine)*.009-a.bodyPitch*1.12,-.075,.122)
  const frontLimit=g*(.53+transfer+spec.bias)*(1-.21*a.brake)*(spec.drive==='FWD'?1-.145*a.throttle:1)
  const rearLimit=g*(.47-transfer-spec.bias)*(1-.64*hand)*(spec.drive==='RWD'?1-.18*a.throttle:1)
  const sf=a.steer*dir-atan((a.side+front*a.yaw)/max(4,v))
  const sr=-atan((a.side-rear*a.yaw)/max(4,v))
  // Tyres using most of their grip for braking have less left to turn.
  // Progressive rear breakaway keeps momentum through a handbrake flick.
  const combined=sqrt(1-.56*a.brake*a.brake)
  const rearSlip=clamp((abs(sr)-.09)/.24,0,1)
  const ff=frontLimit*tanh(sf*10.9)*combined
  const fr=rearLimit*tanh(sr*12.8)*combined*(1-.16*rearSlip)
  const lateral=airborne?0:ff+fr-gravity*road.bank
  // Yaw moment and stability control. Loosening the rear axle lets the car rotate.
  const safeYaw=(1.08+.60*hand)*g/max(5,v)
  const desired=clamp(a.steer*a.speed/l,-safeYaw,safeYaw)
  // During a slide, taper the stability assist. Opposite lock can still
  // arrest rotation even when both axles are near the traction limit.
  const damping=(assist?4.8:2.7)*spec.balance*(1-.66*max(hand,slide))
  const countersteer=clamp(-a.steer/lock*sign(a.yaw),0,1)
  const catchTorque=(assist?5:3.5)*slide*countersteer*a.yaw
  const yawAcc=(ff*front-fr*rear)/1.48+damping*(desired-a.yaw)+hand*a.steer*1.7-catchTorque
  a.yaw=airborne?a.yaw*.993:clamp(a.yaw+yawAcc*DT,-1.85,1.85)
  let side=a.side+(lateral-a.yaw*a.speed)*DT
  const low=clamp((8-v)/4,0,1)
  a.yaw=mix(a.yaw,desired,low*.22)
  side=mix(side,rear*a.yaw,low*.36)
  if(v<.25 && !gas && !pedal){a.yaw=0;side=0}
  // Bleed off excessive slip as a force over time. Clipping lateral velocity
  // here would instantly change the direction of travel on handbrake release.
  const slipLimit=max(.45,v*((assist?.25:.32)+.15*hand))
  a.side=airborne?side:side-sign(side)*max(0,abs(side)-slipLimit)*.035
  const slope=airborne?0:road.g*cos(angle)+road.bank*sin(angle)
  const ax=engine-gravity*slope+a.side*a.yaw-abs(ff*sin(a.steer))*dir
  let speed=a.speed+ax*DT
  speed=sign(speed)*max(0,abs(speed)-(drag+braking)*DT)
  if(!boosting && !gas && !pedal && v<.15)speed=0
  // Let drag shed any excess speed on boost exit.
  a.speed=clamp(speed,-10.5,top+.18+(withPowers?11:0))
  a.heading+=a.yaw*DT
  const d=angle+a.yaw*DT*.5
  const ds=(speed*cos(d)-a.side*sin(d))*DT/max(.65,1-road.k*a.offset)
  const outSpeed=speed*sin(d)+a.side*cos(d)
  a.dist+=ds
  a.offset+=outSpeed*DT
  if(obstacle?.rock&&!airborne&&!a.stone&&abs(a.dist-obstacle.d)<1.96&&abs(a.offset-obstacle.x)<1.23){
    a.stone=.75
    const deflect=sign(a.offset-obstacle.x)||1
    const force=v*clamp(1-abs(a.offset-obstacle.x)*.45,.3,1)
    impact(a,force)
    hardHit(a,force*.63)
    a.speed*=a.crashLeft?.34:.76
    a.side+=deflect*min(4,force*.21)
    a.yaw+=deflect*min(.85,force*.045)
    a.vertical+=min(1.5,force*.13)
  }
  // Reflect the outward component at the barrier while preserving body heading.
  const sideSign=sign(a.offset), limit=track.wall(sideSign,a.dist)
  if(abs(a.offset)>limit){
    const hit=max(0,outSpeed*sideSign)
    impact(a,hit)
    a.offset=sideSign*(limit-.04)
    // Dissipate the normal component independently of travel along the
    // fence. A square hit stops the car, a scrape can carry on downstage.
    const square=clamp((hit/max(1,Math.hypot(a.speed,a.side))-.54)/.42,0,1)
    const tangent=(a.speed*cos(d)-a.side*sin(d))*max(.5,1-hit*.024)*(1-square)
    const normal=outSpeed-sideSign*hit*(1+.14*(1-square))
    const forward=tangent*cos(d)+normal*sin(d)
    const sideways=normal*cos(d)-tangent*sin(d)
    hardHit(a,Math.hypot(a.speed-forward,a.side-sideways))
    a.speed=forward
    a.side=sideways
    a.pitchRate-=min(.88,hit*.045)
    a.rollRate+=sideSign*min(.56,hit*.036)
    a.yaw=clamp(a.yaw-sideSign*min(.48,hit*.055),-1.85,1.85)
  }
  if(a.dist<-13){a.dist=-13;a.speed=0;a.side=0}
  a.skid=approach(a.skid,airborne?0:clamp((max(abs(sr),abs(sf))-.057)*4+.65*hand+.31*a.brake,0,1)*clamp(v/7,0,1),9)
  // Damped chassis motion continues across steering reversals and settles
  // after compression, independently of the tyre and airborne integrators.
  const pitchTarget=clamp((engine-(braking+drag)*dir*min(1,v))*.004,-.051,.047)
  const rollTarget=clamp(lateral*.007/spec.stiffness,-.105,.105)
  a.pitchRate+=((pitchTarget-a.bodyPitch)*180-18*a.pitchRate)*DT
  a.rollRate+=((rollTarget-a.bodyRoll)*152*spec.stiffness-15*Math.sqrt(spec.stiffness)*a.rollRate)*DT
  a.bodyPitch+=a.pitchRate*DT
  a.bodyRoll+=a.rollRate*DT
  const rough=(track.cfg.surface==='Tarmac'?.0013:.005)+.017*loose
  const bump=airborne?0:rough*(sin(a.dist*1.81)+sin(a.dist*3.07)+sin(a.dist*.58))*min(1,v/14)
  a.vertical+=((bump-a.heave)*245*spec.stiffness-a.vertical*16*Math.sqrt(spec.stiffness))*DT
  a.heave+=a.vertical*DT
  if(airborne)flight(track,a,worldY,ds)
  if(a.crashLeft)a.dist=min(a.dist,track.length-.001)
  if(a.dist>=track.splits[1])a.checkpoint=track.splits[1]
  else if(a.dist>=track.splits[0])a.checkpoint=max(a.checkpoint,track.splits[0])
  if(!a.crashLeft && track.battle && withPowers)collectBattery(track,a)
  if(a.dist>=track.length){
    a.time-=DT*(a.dist-track.length)/max(ds,1e-9)
    a.dist=track.length;a.finished=1
  }
  position(track,a)
}

// Impulses are applied by the host after every driver has stepped. Express
// both cars in the same road frame, including their current drift angles.
function separate(track,a,along,across){
  a.dist=clamp(a.dist+along,-13,track.length-.001)
  const lane=a.offset+across
  const limit=track.wall(sign(lane),a.dist)
  a.offset=clamp(lane,-limit,limit)
  position(track,a)
}

function collide(track,a,b){
  if(abs(a.dist-b.dist)>6 || abs(a.offset-b.offset)>5 || abs(a.jumpHeight-b.jumpHeight)>1.35)return
  track.at((a.dist+b.dist)*.5,road)
  const scale=max(.65,1-road.k*(a.offset+b.offset)*.5)
  const ds=(b.dist-a.dist)*scale,dx=b.offset-a.offset
  const ca=cos(a.heading-road.h),sa=sin(a.heading-road.h)
  const cb=cos(b.heading-road.h),sb=sin(b.heading-road.h)
  const first=specFor(a.car,a.build),second=specFor(b.car,b.build)
  const halfA=.83*first.wheelbase,halfB=.83*second.wheelbase,width=.91

  // Test both axes of both oriented rectangles. The least overlap gives the
  // collision normal, so a door scrape does not kill forward momentum.
  let depth=Infinity,ns=0,nx=0
  for(let i=0;i<4;i++){
    const c=i<2?ca:cb,s=i<2?sa:sb
    const u=i%2?-s:c,v=i%2?c:s
    const spanA=halfA*abs(u*ca+v*sa)+width*abs(v*ca-u*sa)
    const spanB=halfB*abs(u*cb+v*sb)+width*abs(v*cb-u*sb)
    const gap=ds*u+dx*v
    const overlap=spanA+spanB-abs(gap)
    if(overlap<=0)return
    if(overlap<depth){
      const direction=gap<0?-1:1
      depth=overlap
      ns=u*direction
      nx=v*direction
    }
  }
  const forwardA=ns*ca+nx*sa,rightA=nx*ca-ns*sa
  const forwardB=ns*cb+nx*sb,rightB=nx*cb-ns*sb
  const arm=(ds*nx-dx*ns)*.5
  const closing=a.speed*forwardA+a.side*rightA-b.speed*forwardB-b.side*rightB+arm*(a.yaw+b.yaw)
  const invA=1/first.mass,invB=1/second.mass
  if(closing>0){
    impact(a,closing)
    impact(b,closing)
    // Uniform body inertia and low restitution keep hard contacts inelastic.
    const inertiaA=3*invA/(halfA*halfA+width*width)
    const inertiaB=3*invB/(halfB*halfB+width*width)
    const impulse=1.14*closing/(invA+invB+arm*arm*(inertiaA+inertiaB))
    hardHit(a,impulse*invA)
    hardHit(b,impulse*invB)
    a.speed-=impulse*invA*forwardA
    a.side-=impulse*invA*rightA
    b.speed+=impulse*invB*forwardB
    b.side+=impulse*invB*rightB
    a.yaw=clamp(a.yaw-impulse*arm*inertiaA,-1.85,1.85)
    b.yaw=clamp(b.yaw-impulse*arm*inertiaB,-1.85,1.85)
  }
  const correction=(depth+.002)/(invA+invB)
  separate(track,a,-ns*correction*invA/scale,-nx*correction*invA)
  separate(track,b,ns*correction*invB/scale,nx*correction*invB)
}

export function resolveCollisions(track,field){
  for(let i=0;i<field.length;i++){
    const a=field[i]
    if(!a || a.finished || a.wreck || a.resetWait)continue
    for(let j=i+1;j<field.length;j++){
      const b=field[j]
      if(!b || b.finished || b.wreck || b.resetWait)continue
      collide(track,a,b)
      if(a.crashLeft)break
    }
  }
}
