import test from 'node:test'
import assert from 'node:assert/strict'
import {Race,Controls,readPad} from '../public/src/race.js'
import {makeTrack,spawn,step} from '../public/src/physics.js'

function mockNavigator(t,getGamepads){
  const saved=Object.getOwnPropertyDescriptor(globalThis,'navigator')
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{getGamepads}})
  t.after(()=>{
    if(saved)Object.defineProperty(globalThis,'navigator',saved)
    else delete globalThis.navigator
  })
}
test('keyboard input stays available if a browser restricts gamepads',t=>{
  mockNavigator(t,()=>{throw new Error('Restricted')})
  const input=new Controls(()=>{})
  input.keys.add('KeyW')
  input.keys.add('ArrowLeft')
  input.keys.add('Space')
  const cmd=input.read(true)
  assert.equal(cmd.gas,1)
  assert.equal(cmd.steer,-1)
  assert.equal(cmd.handbrake,true)
  input.clear()
  assert.equal(input.read(true).gas,0)
  assert.equal(input.read(true).handbrake,false)
})

test('a controller in a secondary slot sends analog input and one pause per press',t=>{
  const pad={connected:true,axes:[-.55],buttons:Array.from({length:18},()=>({pressed:false,value:0}))}
  mockNavigator(t,()=>[null,pad])
  assert.equal(readPad(),pad)
  const actions=[]
  const input=new Controls(action=>actions.push(action))
  pad.buttons[7].value=.74
  pad.buttons[9].pressed=true
  const cmd=input.read(true)
  assert.equal(cmd.gas,.74)
  assert.ok(Math.abs(cmd.steer+.5)<.001)
  for(let i=0;i<100;i++)input.read(true)
  assert.deepEqual(actions,['pause'])
  pad.buttons[9].pressed=false
  input.read(true)
  pad.buttons[9].pressed=true
  input.read(true)
  assert.deepEqual(actions,['pause','pause'])
})

test('multiplayer menu brings a car to a stop without engaging reverse',()=>{
  const track=makeTrack(3)
  for(const initial of [0,2,9,24]){
    const state=spawn(track,0)
    state.speed=initial
    const party={track,state,rivals:[],me:{paint:0},elapsed:0,
      frame(input){step(track,state,input);return state}}
    const race=new Race({assist:true},null,party)
    race.paused=true
    const ctrl=new Controls(()=>{})
    for(let i=0;i<800;i++)race.run(.01,ctrl)
    assert.equal(state.speed,0)
    assert.ok(state.dist>=0)
    assert.ok(state.gear>=1)
    assert.ok(state.time>7.95)
  }
})

test('a solo replay keeps its own vehicle even with a faster party record',()=>{
  const best={car:2,paint:1,time:59,ghostCar:1,ghostPaint:4,ghostTime:64,ghost:[[0,0,0,0],[2,0,0,0]]}
  const race=new Race({stage:0,car:0,paints:[0],best:[best],solo:'best'},null)
  assert.equal(race.rivals[0].car,1)
  assert.equal(race.rivals[0].paint,4)
  assert.equal(race.rivals[0].record,best.ghost)
  race.paused=true
  race.run(.25,{})
  assert.equal(race.elapsed,-3)
})
