import {minePoint,fireManual} from './gunnery.js'
export const NITRO=1, ROCKET=2, SHIELD=4, MINE=8, GUN=16, GRIP=32
export const boosts=[
  {id:NITRO,name:'Nitrous',icon:'nitro',timer:'nitroWait',effect:'nitro',cooldown:12,cost:0,tip:'Extra acceleration and speed for 5 seconds.'},
  {id:GRIP,name:'Grip',icon:'car',timer:'gripWait',effect:'gripTime',cooldown:10,cost:500,tip:'22% more tyre grip for 6 seconds.'},
  {id:SHIELD,name:'Shield',icon:'shield',timer:'shieldWait',effect:'shield',cooldown:10,cost:750,tip:'Block weapon hits for 3 seconds in Battle Rally.'}
]
export const lootNames={2:'Rocket',8:'Tripmine',16:'Machine gun'}
export const powers=[
  {id:1,key:'Q',pad:'LB',button:4,icon:'nitro',name:'Boost',tip:'Use your garage power. Drift to recharge faster.'},
  {id:2,key:'E',pad:'RB',button:5,icon:'rocket',name:'Loot',tip:'Collect a box for a rocket, tripmine or machine gun. Fire toward a rival or lay a trap.'}
]
export const flightTime=1.4
export const wreckTime=1.6
export const batterySpacing=95
export const batteryStart=40
const lanes=[0,-2.35,2.35,0,2.35,-2.35]
export const batteryLane=i=>lanes[i%lanes.length]
export const batteryAt=i=>batteryStart+i*batterySpacing

export function battleState(slot){
  return {slot,manual:0,aimYaw:0,aimPitch:0,missile:0,mx:0,my:0,mz:0,vx:0,vy:0,vz:0,
    boostType:NITRO,loot:0,gripTime:0,gripWait:0,machineGun:0,gunX:0,gunY:0,gunZ:0,armor:2,kos:0,pickups:0,nextBattery:0,
    nitro:0,shield:0,wreck:0,hit:0,blocked:0,directHit:0,deflected:0,
    nitroWait:0,rocketWait:0,shieldWait:0,mineWait:0,
    mine:0,mineDist:0,mineLane:0,fire:0,incoming:0,attacker:0,launchDist:0,launchLane:0}
}

export const drifting=a=>a.speed>8 && Math.abs(a.side)>a.speed*.115 && a.offroad<.45

function recharge(a,seconds){
  for(const power of boosts)a[power.timer]=Math.max(0,a[power.timer]-seconds)
}

// This part can also run during prediction. Only the race host resolves hits.
export function updatePowers(track,a,input,dt){
  recharge(a,drifting(a)?dt*2:dt)
  a.machineGun=Math.max(0,a.machineGun-dt)
  a.gripTime=Math.max(0,a.gripTime-dt)
  a.mineWait=Math.max(0,a.mineWait-dt)
  a.rocketWait=Math.max(0,a.rocketWait-dt)
  a.nitro=Math.max(0,a.nitro-dt)
  a.shield=Math.max(0,a.shield-dt)
  a.mine=Math.max(0,a.mine-dt)
  a.incoming=Math.max(0,a.incoming-dt)
  a.hit=Math.max(0,a.hit-dt)
  a.blocked=Math.max(0,a.blocked-dt)
  a.directHit=Math.max(0,a.directHit-dt)
  a.deflected=Math.max(0,a.deflected-dt)
  a.fire=0
  if(a.wreck>0){
    a.wreck=Math.max(0,a.wreck-dt)
    if(!a.wreck){
      a.armor=2
      a.shield=3
      a.nitroWait=0
      a.speed=9
      a.offset=0
      a.heading=track.at(a.dist).h
      a.gear=1
    }
    return false
  }
  const request=input.powers||0
  if(request&NITRO){
    const spec=boosts.find(b=>b.id===a.boostType)
    if(spec&&!a[spec.timer]&&!a[spec.effect]&&(spec.id!==NITRO||a.gear>0)){
      a[spec.effect]=spec.id===NITRO?5:spec.id===GRIP?6:3
      a[spec.timer]=spec.cooldown
    }
  }
  if(track.battle && request&ROCKET && a.loot){
    if(a.loot===ROCKET&&a.manual&&a.missile)return true
    if(a.loot===ROCKET)a.fire=1
    if(a.loot===GUN)a.machineGun=1.2
    if(a.loot===MINE){
      const point=a.manual?minePoint(track,a,{yaw:a.aimYaw,pitch:a.aimPitch}):null
      if(a.manual&&!point)return true
      a.mine=8
      a.mineDist=point?.dist??a.dist-3
      a.mineLane=point?.lane??a.offset
      a.mineWait=.5
    }
    a.loot=0
  }
  return true
}

export function collectBattery(track,a){
  const d=batteryAt(a.nextBattery)
  if(d>track.length-20 || a.dist<d)return
  if(Math.abs(a.offset-batteryLane(a.nextBattery))<2.5 && a.jumpHeight<2.25){
    // Seed drops by slot and checkpoint so client prediction agrees with the host.
    const i=a.nextBattery
    if(!a.loot)a.loot=[ROCKET,GUN,MINE][(a.slot-1+i+(i?track.cfg.id:0))%3]
    a.pickups++
    recharge(a,3)
  }
  a.nextBattery++
}

export function rocketTarget(field,driver){
  let target=null,range=180
  for(const other of field){
    if(other===driver || other.finished || other.crashLeft || other.wreck || other.attacker)continue
    const gap=Math.abs(other.dist-driver.dist)
    if(gap<=range){range=gap;target=other}
  }
  return target
}

function strike(target,source){
  if(target.shield>0){
    target.blocked=.65
    if(source && !source.finished)source.deflected=.65
    return
  }
  // A single blast can break only one segment, even inside a cluster of mines.
  if(target.crashLeft || target.hit || target.wreck)return
  target.hit=.6
  if(source && !source.finished)source.directHit=.6
  target.armor--
  target.speed*=.78
  target.nitro=0
  if(target.armor)return
  if(source && !source.finished)source.kos++
  target.machineGun=target.gripTime=target.loot=0
  target.wreck=wreckTime
  target.side=target.speed=target.yaw=target.steer=target.handPressure=0
  target.incoming=target.attacker=0
  target.impact=1
}

// Run once after every driver has moved. Slots stay fixed through a race,
// including disconnects, so an in-flight rocket cannot switch targets.
export function resolveBattle(field,track,dt=.01){
  for(const a of field){
    if(a.finished || a.crashLeft || a.wreck){
      a.missile=0
      continue
    }
    if(a.manual||a.missile)fireManual(track,field,a,strike,dt)
    if(a.manual)continue
    if(a.machineGun>0){
      let victim=null,range=90
      const dx=Math.sin(a.heading),dz=-Math.cos(a.heading)
      for(const other of field){
        if(other===a||other.finished||other.crashLeft||other.wreck)continue
        const x=other.x-a.x,z=other.z-a.z,along=x*dx+z*dz
        if(along>0 && along<range && Math.abs(x*dz-z*dx)<2.4+along*.14){
          victim=other;range=along
        }
      }
      a.gunX=victim?.x??a.x+dx*range
      a.gunY=victim?victim.y+victim.jumpHeight+.8:a.y+a.jumpHeight+.85
      a.gunZ=victim?.z??a.z+dz*range
      if(victim && !victim.hit && !victim.blocked)strike(victim,a)
    }
    if(!a.fire)continue
    const target=rocketTarget(field,a)
    if(!target)continue
    target.incoming=flightTime
    target.attacker=a.slot
    target.launchDist=a.dist
    target.launchLane=a.offset
    a.rocketWait=.5
  }
  for(const driver of field){
    if(driver.finished)continue
    if(driver.attacker && !driver.incoming){
      const source=field[driver.attacker-1]
      driver.attacker=0
      strike(driver,source)
    }
    if(!driver.mine)continue
    for(const other of field){
      if(other===driver || other.finished || other.crashLeft || other.wreck || other.jumpHeight>.55)continue
      if(Math.abs(driver.mineDist-other.dist)>1.3 || Math.abs(driver.mineLane-other.offset)>1.55)continue
      driver.mine=0
      strike(other,driver)
      break
    }
  }
}
