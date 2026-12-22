import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn,makeTrack,step} from '../public/src/physics.js'
import {stages} from '../public/src/data.js'

test('all stage hazards are deterministic with a clear line through the rocks',()=>{
  for(const {id} of stages){
    const track=makeTrack(id)
    assert.deepEqual(track.hazards,makeTrack(id).hazards)
    assert.ok(track.hazards.some(h=>!h.rock))
    assert.ok(track.hazards.some(h=>h.rock))
    for(const h of track.hazards){
      assert.equal(track.atMetre[h.d],h)
      if(h.rock)assert.ok(Math.abs(h.x)>1.3)
    }
  }
})
test('mud survives time and recovery until wiped, airborne cars stay clean',()=>{
  const t=makeTrack(0),a=spawn(t)
  a.dist=t.hazards[0].d;a.speed=14
  const air={...a,jumpHeight:1}
  step(t,a,{})
  step(t,air,{})
  const stamp=a.mud
  assert.ok(stamp>0)
  assert.equal(air.mud,0)
  step(t,a,{})
  assert.equal(a.mud,stamp)
  for(let i=0;i<355;i++)step(t,a,{})
  step(t,a,{reset:true})
  assert.equal(a.mud,stamp)
  step(t,a,{wipe:true})
  for(let i=0;i<55;i++)step(t,a,{})
  assert.equal(a.mud,0)
})
test('a direct high-speed rock hit launches, rolls and lands before recovery',()=>{
  const t=makeTrack(0),a=spawn(t),h=t.hazards.find(h=>h.rock)
  a.dist=h.d-2;a.offset=h.x;a.heading=t.at(a.dist).h;a.speed=35
  step(t,a,{})
  assert.ok(a.crashLeft)
  let peak=0
  for(let i=0;i<150;i++){
    step(t,a,{})
    peak=Math.max(peak,a.jumpHeight)
  }
  assert.ok(peak>.5&&peak<2.5)
  assert.ok(Math.abs(a.tumble)>2)
  assert.equal(a.jumpHeight,0)
  step(t,a,{reset:true})
  assert.equal(a.tumble,0)
})

test('rain and fog roll through every stage and wet tyres brake less effectively',async()=>{
  const {rainAt,fogAt}=await import('../public/src/weather.js')
  for(const {id} of stages){
    const conditions=Array.from({length:76},(_,t)=>[rainAt(id,t),fogAt(id,t)])
    assert.ok(conditions.some(([rain,fog])=>!rain&&!fog))
    assert.ok(conditions.some(([rain,fog])=>rain===1&&fog>=.8))
  }
  const t=makeTrack(0),car=spawn(t)
  car.speed=20
  const wet={...car,time:16}
  for(let i=0;i<50;i++){
    step(t,car,{brake:1})
    step(t,wet,{brake:1})
  }
  assert.ok(wet.speed>car.speed)
})
