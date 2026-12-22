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
test('a driven puddle splashes once and dries, jumping over it keeps glass clean',()=>{
  const t=makeTrack(0),a=spawn(t)
  a.dist=t.hazards[0].d;a.speed=14
  const air={...a,jumpHeight:1}
  step(t,a,{})
  step(t,air,{})
  assert.equal(a.mud,3.5)
  assert.equal(air.mud,0)
  step(t,a,{})
  assert.ok(a.mud<3.5)
  for(let i=0;i<355;i++)step(t,a,{})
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
