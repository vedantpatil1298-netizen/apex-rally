import test from 'node:test'
import assert from 'node:assert/strict'
import {battleState,resolveBattle,updatePowers,MINE,ROCKET} from '../public/src/battle.js'
const car=(slot,x,z)=>({...battleState(slot),x,y:0,z,heading:0,dist:-z,jumpHeight:0,speed:0})
const road={battle:true,length:500,half:5,at(d,p){Object.assign(p,{x:0,y:0,z:-d,sin:0,cos:1,bank:0})}}
test('manual burst misses just outside the body and stops at nearest car',()=>{
  const a=car(1,0,0),b=car(2,1,-20),c=car(3,0,-35)
  Object.assign(a,{manual:1,machineGun:1,aimPitch:-.03})
  resolveBattle([a,b,c],road)
  assert.equal(b.armor,2)
  assert.equal(c.armor,1)
  b.x=0;c.hit=0
  resolveBattle([a,c,b],road)
  assert.equal(b.armor,1)
  assert.equal(c.armor,1)
})
test('missiles fly straight after launch, including when the sight moves',()=>{
  const a=car(1,0,0),b=car(2,0,-26),c=car(3,0,-38)
  Object.assign(a,{manual:1,fire:1,aimPitch:-.025})
  resolveBattle([a,b,c],road)
  a.fire=0;a.aimYaw=1;b.x=1.1
  for(let i=0;i<50;i++)resolveBattle([a,b,c],road)
  assert.equal(b.armor,2)
  assert.equal(c.armor,1)
  assert.equal(a.missile,0)
})
test('manual mines require a road intersection and can be aimed behind',()=>{
  const a=car(1,0,-30)
  Object.assign(a,{manual:1,loot:MINE,aimYaw:Math.PI})
  updatePowers(road,a,{powers:ROCKET},.01)
  assert.equal(a.loot,MINE)
  a.aimPitch=-.3
  updatePowers(road,a,{powers:ROCKET},.01)
  assert.equal(a.loot,0)
  assert.ok(a.mineDist>24&&a.mineDist<25)
})
