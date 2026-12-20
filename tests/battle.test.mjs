import test from 'node:test'
import assert from 'node:assert/strict'
import {makeTrack,spawn,step} from '../public/src/physics.js'
import {resolveBattle,NITRO,ROCKET,MINE,SHIELD,GUN,GRIP,batteryAt} from '../public/src/battle.js'

function setup(battle=true){
  const track=makeTrack(5,battle)
  const a=spawn(track,4,1,true),b=spawn(track,7,2,true)
  const field=[a,b]
  function advance(ticks,first=0,second=0){
    for(let tick=0;tick<ticks;tick++){
      step(track,a,{powers:tick===0?first:0})
      step(track,b,{powers:tick===0?second:0})
      if(battle)resolveBattle(field)
    }
  }
  return {track,a,b,advance}
}

test('classic races allow the equipped boost while loot stays in battle mode',()=>{
  const {a,b,advance}=setup(false)
  b.boostType=GRIP
  advance(1,NITRO|ROCKET,NITRO)
  assert.equal(a.nitro,5)
  assert.equal(a.nitroWait,12)
  assert.equal(b.gripTime,6)
  assert.equal(b.nitro,0)
  a.dist=batteryAt(0)
  advance(1,ROCKET)
  assert.equal(a.pickups,0)
  assert.equal(a.loot,0)
  assert.equal(b.incoming,0)
})

test('grip boosts increase braking force for the equipped car',()=>{
  const {track,a}=setup(false)
  a.speed=25
  a.boostType=GRIP
  const baseline={...a}
  for(let i=0;i<20;i++){
    step(track,a,{brake:1,powers:i===0?NITRO:0})
    step(track,baseline,{brake:1})
  }
  assert.ok(a.speed<baseline.speed-.4)
})

test('a rocket miss consumes the loot and a shield blocks a follow-up attack',()=>{
  const {a,b,advance}=setup()
  a.loot=ROCKET
  b.dist=190
  advance(1,ROCKET)
  assert.equal(b.incoming,0)
  assert.equal(a.loot,0)
  b.dist=50
  b.boostType=SHIELD
  a.loot=ROCKET
  advance(50,ROCKET)
  assert.ok(b.incoming>0)
  advance(100,0,NITRO)
  assert.ok(b.blocked>0)
  assert.equal(b.armor,2)
  advance(160,ROCKET)
  assert.equal(b.incoming,0)
  assert.equal(b.armor,2)
})

test('two hits award one knockout, with a protected respawn at the same distance',()=>{
  const {a,b,advance}=setup()
  b.dist=35
  a.loot=ROCKET
  advance(150,ROCKET)
  assert.equal(b.armor,1)
  advance(460)
  a.loot=ROCKET
  advance(150,ROCKET)
  assert.equal(b.armor,0)
  assert.equal(a.kos,1)
  const at=b.dist
  advance(100,0,NITRO|ROCKET)
  assert.equal(b.dist,at)
  assert.equal(b.speed,0)
  assert.ok(b.wreck>0)
  assert.equal(a.incoming,0)
  advance(60)
  assert.equal(b.wreck,0)
  assert.equal(b.armor,2)
  assert.ok(b.shield>2 && b.speed>0)
  assert.equal(b.nitroWait,0)
  assert.equal(a.kos,1)
})

test('tripmines need loot and only strike grounded rivals in their lane',()=>{
  const {a,b,advance}=setup()
  a.dist=20
  b.dist=17
  advance(1,MINE)
  assert.equal(a.mine,0)
  a.loot=MINE
  advance(1,ROCKET)
  assert.equal(b.armor,2)
  assert.ok(a.mine>0)
  b.offset=a.offset
  b.jumpHeight=1
  advance(1)
  assert.equal(b.armor,2)
  b.jumpHeight=0
  advance(1)
  assert.equal(b.armor,1)
  assert.equal(a.mine,0)
  assert.equal(a.armor,2)
  advance(100)
  assert.equal(b.armor,1)
})

test('each driver collects their own drop and gunfire hits only a rival ahead',()=>{
  const {a,b,advance}=setup()
  assert.equal(batteryAt(0),40)
  assert.equal(batteryAt(1),135)
  a.dist=b.dist=batteryAt(0)
  advance(1)
  assert.equal(a.loot,ROCKET)
  assert.equal(b.loot,GUN)
  b.dist+=12
  advance(1,0,ROCKET)
  assert.ok(b.machineGun>0)
  assert.equal(b.loot,0)
  assert.equal(a.armor,2)
  a.dist=b.dist+24
  advance(1)
  assert.equal(a.armor,1)
})

test('nitro accelerates, boxes reduce cooldowns once and sliding recharges faster',()=>{
  const {a,b,advance}=setup()
  advance(100,NITRO)
  assert.ok(a.speed>b.speed+8)
  assert.ok(a.nitro>4 && a.nitroWait>11)
  a.offset=0
  a.dist=batteryAt(0)-.01
  advance(1)
  assert.equal(a.pickups,1)
  assert.ok(Math.abs(a.nitroWait-8)<.0001)
  a.dist=batteryAt(0)-.01
  const before=a.nitroWait
  a.side=-3
  advance(1)
  assert.equal(a.pickups,1)
  assert.ok(Math.abs(before-a.nitroWait-.02)<.0001)
})

test('manual recovery preserves incoming fire, previous damage and cooldowns',()=>{
  const {track,a,b,advance}=setup()
  b.armor=1
  a.loot=ROCKET
  advance(1,ROCKET,NITRO)
  step(track,b,{reset:true})
  assert.ok(b.incoming>0)
  assert.equal(b.armor,1)
  assert.ok(b.nitroWait>6)
  assert.equal(b.nitro,0)
  advance(150)
  assert.equal(a.kos,1)
})
