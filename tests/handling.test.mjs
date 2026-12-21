import test from 'node:test'
import assert from 'node:assert/strict'
import {makeTrack,spawn,step} from '../public/src/physics.js'

test('starter AWD launches quickly and tapers as speed climbs',()=>{
  const track=makeTrack(0),a=spawn(track)
  for(let i=0;i<200;i++)step(track,a,{gas:1})
  const first=a.speed*3.6
  assert.ok(first>53 && first<63)
  for(let i=0;i<200;i++)step(track,a,{gas:1})
  assert.ok(a.speed*3.6>94 && a.speed*3.6<105)
  assert.ok(a.speed*3.6<first*2)
})

test('a square 87 km/h hit stops the car while a glancing hit preserves motion',()=>{
  const track=makeTrack(0)
  function hit(angle){
    const car=spawn(track)
    car.heading=angle
    car.speed=87/3.6
    car.offset=track.wall(1)-.005
    step(track,car,{})
    assert.equal(car.hits,1)
    return car
  }
  const square=hit(Math.PI/2),scrape=hit(.17)
  assert.ok(Math.hypot(square.speed,square.side)<.1)
  assert.ok(scrape.speed>19 && scrape.side<0)
  assert.ok(square.pitchRate<0)
  for(let i=0;i<100;i++)step(track,square,{})
  assert.ok(Math.abs(square.bodyPitch)<.002 && Math.abs(square.bodyRoll)<.002)
})

test('braking loads the nose progressively and recovery clears suspension motion',()=>{
  const track=makeTrack(0),a=spawn(track)
  a.speed=24
  step(track,a,{brake:1})
  assert.ok(a.pitchRate<0 && a.bodyPitch>-.002)
  for(let i=0;i<25;i++)step(track,a,{steer:.6,brake:1})
  assert.ok(a.bodyPitch<-.03 && a.bodyRoll>.01)
  step(track,a,{reset:true})
  assert.deepEqual([a.pitchRate,a.rollRate,a.bodyPitch,a.bodyRoll],[0,0,0,0])
})
