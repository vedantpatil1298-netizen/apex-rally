import test from 'node:test'
import assert from 'node:assert/strict'
import {cars,stages} from '../public/src/data.js'
import {DT,makeTrack,spawn,step,resolveCollisions} from '../public/src/physics.js'

test('each course has real crests that launch a fast car and let it land smoothly',()=>{
  for(const stage of stages){
    const track=makeTrack(stage.id)
    assert.ok(track.jumps.length>0)
    for(const crest of track.jumps){
      const car=spawn(track)
      car.dist=crest-12
      car.heading=track.at(crest).h
      car.speed=110/3.6
      let peak=0
      for(let i=0;i<250;i++){
        const previousHeight=car.y+car.jumpHeight
        const previousVelocity=car.jumpVelocity
        const previousPitch=car.pitch
        step(track,car,{})
        if(peak){
          assert.ok(Math.abs(car.pitch-previousPitch)<.05)
          if(!car.jumpHeight)break
          const expected=previousHeight+(previousVelocity-9.81*DT*.5)*DT
          assert.ok(Math.abs(car.y+car.jumpHeight-expected)<1e-6)
        }
        peak=Math.max(peak,car.jumpHeight)
      }
      assert.ok(peak>.08,stage.name+' at '+crest+' m')
      assert.equal(car.jumpHeight,0)
      assert.ok(car.landing>0 && car.vertical<0)
    }
  }
})

test('crest lifts stay modest across rally speeds',()=>{
  for(const stage of stages){
    const track=makeTrack(stage.id)
    for(const speed of [110,150,210])for(const crest of track.jumps){
      const car=spawn(track)
      car.dist=crest-12
      car.heading=track.at(car.dist).h
      car.speed=speed/3.6
      let peak=0
      for(let i=0;i<200 && car.dist<crest+45;i++){
        step(track,car,{})
        peak=Math.max(peak,car.jumpHeight)
      }
      assert.ok(peak>.08)
      assert.ok(peak<(speed===210?2.5:1),`${stage.name}: ${speed} km/h lifted ${peak} m`)
    }
  }
})

test('slow cars stay grounded and airborne steering cannot redirect a jump',()=>{
  const track=makeTrack(0)
  const slow=spawn(track)
  slow.dist=track.jumps[0]-16
  slow.speed=12
  for(let i=0;i<400;i++){
    step(track,slow,{gas:.25})
    assert.equal(slow.jumpHeight,0)
  }
  assert.ok(slow.dist>track.jumps[0]+16)
  const fast=spawn(track)
  fast.dist=track.jumps[0]-16
  fast.speed=30
  for(let i=0;i<100 && fast.jumpHeight<.12;i++)step(track,fast,{})
  assert.ok(fast.jumpHeight>.08)
  const free={...fast}
  for(let i=0;i<20;i++){
    step(track,free,{})
    step(track,fast,{steer:1,handbrake:true,brake:1})
  }
  assert.equal(fast.speed,free.speed)
  assert.equal(fast.heading,free.heading)
  step(track,fast,{reset:true})
  assert.equal(fast.jumpHeight,0)
  assert.equal(fast.jumpVelocity,0)
})

test('a six-car grid has no initial overlaps',()=>{
  const track=makeTrack(1)
  const field=Array.from({length:6},(_,i)=>spawn(track,4,i+1))
  const before=structuredClone(field)
  resolveCollisions(track,field)
  assert.deepEqual(field,before)
})

test('a rear-end impact separates cars and transfers momentum according to mass',()=>{
  const track=makeTrack(0)
  const truck=spawn(track,4),hatch=spawn(track,5)
  truck.speed=25
  hatch.speed=12
  hatch.dist=3.9
  const momentum=()=>cars[4].mass*truck.speed+cars[5].mass*hatch.speed
  const initial=momentum()
  resolveCollisions(track,[truck,hatch])
  assert.ok(hatch.dist-truck.dist>4)
  assert.ok(truck.speed<25 && hatch.speed>truck.speed)
  assert.ok(hatch.speed-12>25-truck.speed)
  assert.ok(Math.abs(momentum()-initial)<1e-6)
  assert.equal(truck.impactSpeed,90)
  assert.equal(hatch.impactSpeed,43.2)
  assert.equal(truck.hits,1)
  assert.equal(hatch.hits,1)
})

test('door contact preserves forward speed and cars can jump over one another',()=>{
  const track=makeTrack(1)
  const a=spawn(track),b=spawn(track)
  a.speed=b.speed=18
  a.side=5
  a.jumpHeight=2
  b.offset=1.73
  resolveCollisions(track,[a,b])
  assert.equal(a.hits,0)
  assert.equal(b.offset,1.73)
  a.jumpHeight=0
  resolveCollisions(track,[a,b])
  assert.equal(a.speed,18)
  assert.equal(b.speed,18)
  assert.ok(b.side>0 && b.offset-a.offset>=1.82)
})

test('barrier reports the speed at contact before slowing the car',()=>{
  const track=makeTrack(0)
  const a=spawn(track)
  a.offset=track.wall(1)-.01
  a.speed=25
  a.heading=.55
  step(track,a,{})
  assert.equal(a.hits,1)
  assert.ok(a.impactSpeed>89 && a.impactSpeed<=90)
  assert.ok(a.speed*3.6<a.impactSpeed)
})
