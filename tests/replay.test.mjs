import test from 'node:test'
import assert from 'node:assert/strict'
import {CRASH_SECONDS,DT,makeTrack,spawn,step,resolveCollisions} from '../public/src/physics.js'
import {CrashReplay} from '../public/src/replay.js'

const t=makeTrack(0)
function hit(speed,angle,gate=0){
  const a=spawn(t,0,0,true)
  a.dist=gate+8
  a.heading=t.at(a.dist).h
  step(t,a,{})
  a.speed=speed
  a.heading+=angle
  a.offset=t.wall(1,a.dist)-.002
  step(t,a,{})
  return a
}

test('low-speed impacts and fast scrapes keep racing',()=>{
  assert.equal(hit(14,Math.PI/2).crashLeft,0)
  assert.equal(hit(41,.09).crashLeft,0)
})
test('hard crash returns to the last gate and preserves elapsed time and damage',()=>{
  for(const gate of [0,...t.splits.slice(0,2)]){
    const a=hit(26,Math.PI/2,gate)
    assert.equal(a.crashLeft,CRASH_SECONDS)
    const time=a.time
    a.armor=1
    for(let i=0;i<Math.round(CRASH_SECONDS/DT);i++)step(t,a,{gas:1,steer:1,powers:1})
    assert.equal(a.crashLeft,0)
    assert.equal(a.dist,gate)
    assert.equal(a.offset,0)
    assert.equal(a.heading,t.at(gate).h)
    assert.equal(a.speed,0)
    assert.equal(a.armor,1)
    assert.ok(Math.abs(a.time-time-CRASH_SECONDS)<.001)
    assert.equal(a.penalty,0)
  }
})
test('head-on collisions trigger for both drivers, skipping only resets the requesting car',()=>{
  const a=spawn(t),b=spawn(t)
  a.speed=b.speed=28
  b.dist=3.9;b.heading=Math.PI
  resolveCollisions(t,[a,b])
  assert.ok(a.crashLeft && b.crashLeft)
  step(t,a,{reset:true})
  step(t,b,{})
  assert.ok(!a.crashLeft && b.crashLeft)
  assert.equal(a.penalty,0)
})
test('replay retains bounded history and samples both drivers without moving the live simulation',()=>{
  const clip=new CrashReplay(),a=spawn(t),b=spawn(t)
  const rivals=[{state:b}]
  for(let i=0;i<1000;i++){
    a.time=i*.01;a.x=i;b.x=i+3
    clip.capture(a,rivals)
  }
  clip.start(t,a,rivals)
  assert.ok(clip.frames.length<=80)
  const x=a.x
  a.x=b.x=0
  clip.sample(CRASH_SECONDS-.5)
  assert.ok(Math.abs(clip.car.x-(x-180))<.01)
  assert.ok(Math.abs(clip.rivals[0].state.x-clip.car.x-3)<.01)
  clip.sample(2.3)
  assert.ok(clip.slow && clip.hit)
  assert.equal(clip.car.x,x)
  assert.equal(a.x,0)
  assert.equal(clip.sample(1).phase,'message')
})
