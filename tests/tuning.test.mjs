import test from 'node:test'
import assert from 'node:assert/strict'
import {profile} from '../public/src/profiles.js'
import {slots,part,purchase,specFor,fit,validBuild} from '../public/src/tuning.js'
import {makeTrack,spawn,step} from '../public/src/physics.js'
import {cars} from '../public/src/data.js'

test('parts are owned per car and persist independently of equipment',()=>{
  const p=profile()
  assert.equal(purchase(p,0,2),false)
  p.credits=2000;p.owned.push(1)
  assert.ok(purchase(p,0,2))
  assert.ok(purchase(p,0,0))
  const q=profile(JSON.parse(JSON.stringify(p)))
  assert.ok(purchase(q,0,2))
  assert.equal(q.credits,1100)
  q.car=1
  assert.equal(q.builds[1],0)
  assert.ok(purchase(q,0,2))
  assert.equal(q.credits,200)
  assert.equal(purchase(q,0,99),false)
})
test('all nine upgrades survive binary snapshots and recovery in every car',()=>{
  const t=makeTrack(0)
  const code=slots.reduce((v,list,i)=>fit(v,i,list.length-1),0)
  assert.equal(validBuild(Math.fround(code)),code)
  assert.equal(validBuild(15),0)
  slots.forEach((s,i)=>assert.equal(part(code,i),s.length-1))
  for(const [id,car] of cars.entries()){
    const a=spawn(t,id,0,true,code),s=specFor(id,code)
    assert.ok(s.power>car.power&&s.top>car.top&&s.mass<car.mass&&s.grip>car.grip)
    a.speed=20
    const stock=spawn(t,id)
    stock.speed=20
    for(let i=0;i<60;i++){step(t,a,{brake:1});step(t,stock,{brake:1})}
    assert.ok(a.speed<stock.speed)
    step(t,a,{reset:true})
    assert.equal(a.build,code)
  }
})
