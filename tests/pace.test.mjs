import test from 'node:test'
import assert from 'node:assert/strict'
import {nextCall,callDistance} from '../public/src/pace.js'
const easy={at:110,grade:6,target:130}
const sharp={at:182,grade:2,target:65}
const track={cfg:{mu:1},notes:[easy,sharp]}
test('voice waits for the approach and anticipates extra braking on snow',()=>{
  assert.equal(nextCall(track,{dist:0,speed:25},-1),-1)
  assert.equal(nextCall(track,{dist:76,speed:25},-1),0)
  assert.equal(nextCall(track,{dist:76,speed:10},-1),-1)
  assert.ok(callDistance(30,sharp,.76)>callDistance(30,sharp,1))
})
test('calls skip passed corners, do not repeat and stay silent at rest',()=>{
  assert.equal(nextCall(track,{dist:107,speed:0},-1),-1)
  assert.equal(nextCall(track,{dist:101,speed:14},0),-1)
  assert.equal(nextCall(track,{dist:126,speed:30},0),1)
  assert.equal(nextCall(track,{dist:140,speed:30},1),-1)
  assert.equal(nextCall(track,{dist:184,speed:30},-1),-1)
})
