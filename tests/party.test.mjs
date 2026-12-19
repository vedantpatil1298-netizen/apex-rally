import test from 'node:test'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
import {startServer} from '../server.mjs'
import WebSocket from '../vendor/ws/wrapper.mjs'
import {Party} from '../public/src/party.js'

async function until(check,timeout=2000) {
  const start=performance.now()
  while (!check()) {
    if (performance.now()-start>timeout) assert.fail('Timed out waiting for '+check.toString())
    await wait(10)
  }
}

async function setup(t) {
  const app=await startServer({port:0,loopback:true})
  const clients=[]
  const errors=[]
  class Socket extends WebSocket {
    constructor(url) { super(url,{origin:app.url}) }
  }
  t.after(async ()=>{
    clients.forEach(p=>p.leave())
    await app.close()
  })
  function client(options={}) {
    const p=new Party({origin:app.url,WebSocket:Socket,onError:message=>errors.push(message),...options})
    clients.push(p)
    return p
  }
  return {app,clients,client,errors}
}

test('local HTTP serves compressed modules with validators and isolates private files',async t=>{
  const {app}=await setup(t)
  assert.equal(app.lan,null)
  const info=await (await fetch(app.url+'/api/info')).json()
  assert.equal(info.limit,6)
  const js=await fetch(app.url+'/src/party.js?v=test')
  assert.equal(js.status,200)
  assert.match(js.headers.get('Content-Type'),/javascript/)
  assert.equal(js.headers.get('Content-Encoding'),'gzip')
  assert.match(await js.text(),/export class Party/)
  const revalidated=await fetch(app.url+'/src/party.js',{headers:{'if-none-match':js.headers.get('etag')}})
  assert.equal(revalidated.status,304)
  assert.equal((await fetch(app.url+'/src/%2e%2e%2f%2e%2e%2fpackage.json')).status,404)
  assert.equal((await fetch(app.url+'/server/parties.mjs')).status,404)
  assert.equal((await fetch(app.url+'/api/info',{method:'POST'})).status,405)
  const status=await new Promise((done,reject)=>{
    const ws=new WebSocket(app.url.replace(/^http/,'ws')+'/party',{origin:'http://example.invalid'})
    ws.on('open',()=>{ws.terminate();reject(new Error('Foreign origin was accepted'))})
    ws.on('error',()=>{})
    ws.on('unexpected-response',(_,res)=>{res.resume();done(res.statusCode)})
  })
  assert.equal(status,403)
})

test('invite, full lobby, host controls, cancellable loading and host succession',async t=>{
  const {client,errors}=await setup(t)
  const host=client()
  await assert.rejects(client().join('000000'),/not found/)
  await assert.rejects(client().join('xyz'),/six-digit/)
  await host.create({name:'Driver',car:2,paint:1},1)
  assert.match(host.room.code,/^\d{6}$/)
  assert.equal(new URL(host.link).searchParams.get('party'),host.room.code)
  host.start()
  await until(()=>errors.length===1)
  assert.match(errors.pop(),/Invite/)
  const guest=client()
  await guest.join(host.room.code,{name:'Driver'})
  assert.equal(guest.me.name,'Driver 2')
  guest.stage(0)
  await until(()=>errors.length===1)
  assert.match(errors.pop(),/Only the host/)
  guest.ready(true)
  await until(()=>host.canStart)
  guest.update({name:'<Vale>',car:3,paint:2})
  await until(()=>host.room.players[1]?.car===3)
  assert.equal(host.room.players[1].name,'Vale')
  assert.equal(host.canStart,false)
  guest.ready(true)
  await until(()=>host.canStart)
  host.stage(3)
  await until(()=>guest.room.stage===3)
  assert.equal(guest.me.ready,false)
  for(let i=2;i<6;i++) {
    const racer=client()
    await racer.join(host.room.code,{name:'Driver'})
    racer.ready()
  }
  await assert.rejects(client().join(host.room.code),/full/)
  guest.ready()
  await until(()=>host.canStart && host.room.players.length===6)
  host.start()
  await until(()=>guest.room.phase==='loading')
  assert.equal(guest.track.cfg.id,3)
  assert.equal(guest.state.car,3)
  guest.cancel()
  await until(()=>host.room.phase==='lobby')
  host.leave()
  await until(()=>guest.host)
  assert.equal(guest.room.players.length,5)
  assert.equal(guest.me.ready,true)
})

test('connection loss aborts loading and a rejoin cannot acknowledge an old race',async t=>{
  const {client}=await setup(t)
  const host=client()
  let disconnected=0
  const guest=client({onClose:()=>disconnected++})
  const {code}=await host.create()
  await guest.join(code)
  guest.ready()
  await until(()=>host.canStart)
  host.start()
  await until(()=>guest.room.phase==='loading')
  const oldRound=guest.room.round
  guest.ws.terminate()
  await until(()=>disconnected===1 && host.room.phase==='lobby')
  assert.equal(guest.connected,false)
  assert.equal(host.room.players.length,1)
  await guest.join(code)
  guest.ready()
  await until(()=>host.canStart)
  host.start()
  await until(()=>guest.room.phase==='loading')
  guest.loaded(oldRound)
  host.loaded()
  await until(()=>guest.room.players[0].loaded)
  assert.equal(guest.me.loaded,false)
  guest.loaded()
  await until(()=>guest.inRace)
  guest.leave()
  await until(()=>host.room.players[1].dnf)
  assert.equal(disconnected,1)
})

test('six synchronized drivers, predicted steering, single recovery, migration and rematch',async t=>{
  const {client,clients,errors}=await setup(t)
  const host=client()
  await host.create()
  for(let i=1;i<6;i++) {
    const guest=client()
    await guest.join(host.room.code,{name:'Pilot '+i,car:i%4,paint:i})
    guest.ready()
  }
  const grid=clients.slice()
  await until(()=>host.canStart && host.room.players.length===6)
  host.start()
  await until(()=>grid.every(p=>p.room.phase==='loading'))
  grid.slice(0,-1).forEach(p=>p.loaded())
  await until(()=>host.room.players.filter(m=>m.loaded).length===5)
  assert.equal(host.inRace,false)
  grid.at(-1).loaded()
  await until(()=>grid.every(p=>p.inRace))
  assert.ok(host.elapsed<0)
  assert.equal(host.rivals.length,5)
  await assert.rejects(client().join(host.room.code),/racing/)
  const guest=grid[1]
  let reset=false
  while (host.elapsed<2.3) {
    for(const p of grid) {
      const pulse=p===guest && p.elapsed>.6 && !reset
      if (pulse) reset=true
      const state=p.frame({gas:1,steer:p===host?.17:0,reset:pulse})
      assert.ok(Number.isFinite(state.x) && Number.isFinite(state.dist))
    }
    await wait(16)
  }
  assert.ok(host.state.dist>10)
  assert.ok(host.state.heading>0)
  assert.equal(guest.state.penalty,2)
  const opponent=host.rivals.find(p=>p.id===guest.id)
  assert.equal(opponent.state.penalty,2)
  assert.ok(Math.abs(opponent.state.dist-guest.state.dist)<3)
  assert.ok(Math.abs(guest.me.progress-guest.state.dist)<3)
  assert.ok(Math.abs(guest.elapsed-host.elapsed)<.1)
  assert.equal(host.standings.length,6)
  host.leave()
  await until(()=>guest.host)
  assert.equal(guest.room.players[0].dnf,true)
  assert.equal(guest.rivals.length,4)
  grid.slice(1).forEach(p=>p.retire())
  await until(()=>grid.slice(1).every(p=>p.room.phase==='results'))
  assert.ok(guest.standings.every(m=>m.dnf))
  guest.rematch()
  await until(()=>guest.room.phase==='lobby')
  assert.equal(guest.room.players.length,5)
  assert.equal(guest.rivals.length,0)
  assert.equal(errors.length,0)
})
