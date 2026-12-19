import test from 'node:test'
import assert from 'node:assert/strict'
import {clamp,cars,stages,random} from '../public/src/data.js'
import {makeTrack,spawn,step,DT} from '../public/src/physics.js'

// A conservative route follower used only to verify course geometry and tyres.
function drive(track,s){
  const car=cars[s.car], v=Math.abs(s.speed), look=Math.min(32,8+v*.65)
  const target=track.point(s.dist+look,0)
  const yaw=Math.atan2(target.x-s.x,s.z-target.z)-s.heading
  const steer=clamp(Math.atan(car.wheelbase*2*Math.sin(yaw)/look)*1.45/(.515/(1+v*v*.0085)+.047),-1,1)
  let speed=37
  for(let d=0;d<=105;d+=5){
    const k=Math.max(.004,Math.abs(track.at(s.dist+d).k))
    const g=9.81*track.cfg.mu*car.grip
    speed=Math.min(speed,Math.sqrt(g*.84/k+Math.max(0,d-13)*1.35*g))
  }
  return {gas:clamp((speed-v)*.48,0,1),brake:clamp((v-speed)*.26,0,.71),steer,assist:true}
}
for(const spec of stages){
  test(`${spec.name} can be finished cleanly in all cars`,()=>{
    const track=makeTrack(spec.id)
    for(const [id,car] of cars.entries()){
      const a=spawn(track,id,id+1)
      let cmd
      for(let i=0;i<18000 && !a.finished;i++){
        if(i%3===0)cmd=drive(track,a)
        step(track,a,cmd)
      }
      assert.equal(a.finished,1,car.name)
      assert.equal(a.dist,spec.length)
      assert.equal(a.hits,0,car.name)
      assert.ok(a.time>spec.length/(car.top/3.6+1)&&a.time<spec.gold*1.1)
      const copy={...a}
      step(track,a,{gas:1,reset:true})
      assert.deepEqual(a,copy)
    }
  })
}
test('acceleration, reverse, steering, recovery and penalty debounce',()=>{
  const t=makeTrack(0),s=spawn(t,0)
  for(let i=0;i<3/DT;i++)step(t,s,{gas:1})
  assert.ok(s.speed>15 && s.gear>1 && s.dist>20)
  for(let i=0;i<35;i++)step(t,s,{steer:1,handbrake:true})
  assert.ok(s.heading>0&&s.skid>.1)
  const d=s.dist
  step(t,s,{reset:true})
  assert.equal(s.dist,d);assert.equal(s.speed,0);assert.equal(s.offset,0)
  step(t,s,{reset:true})
  assert.equal(s.penalty,2)
  for(let i=0;i<180;i++)step(t,s,{brake:1})
  assert.equal(s.gear,-1);assert.ok(s.speed<0&&s.dist<d)
  step(t,s,{reset:true})
  assert.equal(s.penalty,4)
})
test('surface-dependent braking and running wide affect speed',()=>{
  function brake(id,offroad){
    const t=makeTrack(id),s=spawn(t,0)
    s.speed=20
    if(offroad)s.offset=t.half+1
    s.dist=45
    for(let j=0;j<50;j++)step(t,s,{brake:offroad?0:1})
    return s
  }
  assert.ok(brake(1,false).speed<brake(3,false).speed)
  const t=makeTrack(0),s=spawn(t,0)
  s.speed=20;s.dist=45
  for(let j=0;j<50;j++)step(t,s,{})
  assert.ok(brake(0,true).speed<s.speed)
})
test('handbrake release carries lateral momentum and countersteer catches the slide',()=>{
  for(const stage of [0,1,3]) for(const assist of [true,false]){
    const track=makeTrack(stage)
    track.half=100
    track.wall=()=>100
    const a=spawn(track,2)
    a.speed=20
    for(let i=0;i<46;i++)step(track,a,{steer:.8,handbrake:true,gas:.4,assist})
    assert.ok(a.yaw>1 && a.side<-3)

    const neutralExit={...a}
    const sideBeforeRelease=a.side
    const catchSlide={steer:-.75,gas:.4,assist}
    step(track,a,catchSlide)
    assert.ok(Math.abs(a.side-sideBeforeRelease)<.35,'sideways speed must not snap')
    for(let i=1;i<40;i++)step(track,a,catchSlide)
    for(let i=0;i<40;i++)step(track,neutralExit,{gas:.4,assist})
    assert.ok(a.yaw<neutralExit.yaw*.55,'opposite lock must visibly reduce rotation')
  }
})
test('a barrier deflects a slide without snapping the car to the road heading',()=>{
  const track=makeTrack(0)
  const a=spawn(track)
  a.speed=18
  a.heading=.65
  a.offset=track.wall(1)-.02
  step(track,a,{})
  assert.ok(a.impact>0 && a.side<0)
  assert.ok(Math.abs(a.heading-.65)<.02)
})
test('fixed steps are reproducible and keep the vehicle finite within bounds',()=>{
  const t=makeTrack(3),s=spawn(t,3),b=spawn(t,3),rng=random(2382)
  let cmd
  for(let i=0;i<16000&&!s.finished;i++){
    if(i%27===0)cmd={gas:rng(),brake:rng()*.22,steer:rng()*2-1,handbrake:rng()>.83,assist:false}
    step(t,s,cmd);step(t,b,cmd)
    assert.ok(Math.abs(s.offset)<=t.wall(Math.sign(s.offset),s.dist)+1e-6)
    assert.ok(s.dist>=-13&&s.dist<=t.length)
  }
  assert.ok(Object.values(s).every(Number.isFinite))
  assert.deepEqual(s,b)
})

