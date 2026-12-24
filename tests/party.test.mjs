import test from 'node:test'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
import {startServer} from '../server.mjs'
import WebSocket from '../vendor/ws/wrapper.mjs'
import {Party} from '../public/src/party.js'
import {ROCKET,SHIELD,NITRO,GUN,GRIP} from '../public/src/battle.js'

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
  await host.create({name:'Driver',car:2,paint:1,owned:[0,2],boost:NITRO},1)
  await assert.rejects(client().join(host.room.code,{car:2,owned:[0]}),/garage/i)
  assert.match(host.room.code,/^\d{6}$/)
  assert.equal(new URL(host.link).searchParams.get('party'),host.room.code)
  host.start()
  await until(()=>errors.length===1)
  assert.match(errors.pop(),/Invite/)
  const guest=client()
  await guest.join(host.room.code,{name:'Driver',owned:[0,3],builds:[2,0,0,51],boost:GRIP})
  assert.equal(guest.me.name,'Driver 2')
  guest.stage(0)
  await until(()=>errors.length===1)
  assert.match(errors.pop(),/Only the host/)
  guest.ready(true)
  await until(()=>host.canStart)
  guest.update({car:2})
  await until(()=>errors.length===1)
  assert.match(errors.pop(),/garage/i)
  assert.equal(guest.me.car,0)
  assert.equal(host.canStart,true)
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
  assert.equal(guest.state.build,51)
  assert.equal(host.rivals[0].state.build,51)
  assert.equal(guest.state.boostType,GRIP)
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

test('battle mode resets readiness and synchronizes equipped boosts and loot',async t=>{
  const {client,errors}=await setup(t)
  const host=client(),guest=client()
  const {code}=await host.create({car:7,owned:[0,7],boost:SHIELD},5)
  await guest.join(code,{car:4,owned:[0,4],boost:NITRO})
  guest.ready()
  await until(()=>host.canStart)
  guest.mode(true)
  await until(()=>errors.length===1)
  assert.match(errors.pop(),/Only the host/)
  host.mode(true)
  await until(()=>guest.room.battle && !guest.me.ready)
  guest.ready()
  await until(()=>host.canStart)
  host.start()
  await until(()=>guest.room.phase==='loading')
  host.loaded()
  guest.loaded()
  await until(()=>host.inRace && guest.inRace)
  await until(()=>host.elapsed>.05 && guest.elapsed>.05,4500)
  // The host leads on the opening straight so the guest can aim the gun.
  await until(()=>{
    host.frame({gas:1})
    guest.frame({gas:guest.elapsed>.65?1:0})
    return host.state.loot===ROCKET && guest.state.loot===GUN && host.rivals[0].state.loot===GUN
  },7000)
  assert.equal(host.state.boostType,SHIELD)
  assert.equal(guest.state.boostType,NITRO)
  host.frame({gas:1,powers:NITRO|ROCKET})
  guest.frame({gas:1,powers:NITRO|ROCKET})
  await until(()=>{
    host.frame({gas:1})
    guest.frame({gas:1})
    return host.state.blocked>0 && guest.state.incoming>0 && guest.state.machineGun>0
  })
  assert.ok(host.state.shield>0 && guest.state.nitro>0)
  assert.equal(guest.state.loot,0)
  await until(()=>{
    host.frame({gas:1})
    guest.frame({gas:1})
    return guest.state.armor===1 && host.rivals[0].state.armor===1
  },2500)
  assert.equal(host.state.armor,2)
  assert.ok(guest.state.dist>40)
  host.retire()
  guest.retire()
  await until(()=>guest.room.phase==='results')
  host.rematch()
  await until(()=>guest.room.phase==='lobby')
  assert.ok(guest.room.battle)
  assert.equal(guest.state,null)
  assert.deepEqual(errors,[])
})

test('six synchronized drivers, predicted steering, single recovery, migration and rematch',async t=>{
  const {client,clients,errors}=await setup(t)
  const host=client()
  await host.create()
  for(let i=1;i<6;i++) {
    const guest=client()
    await guest.join(host.room.code,{name:'Pilot '+i,car:i%4,paint:i,owned:[0,1,2,3],boost:NITRO})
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
  let reset=false,wiped=false
  while (host.elapsed<2.3) {
    for(const p of grid) {
      const pulse=p===guest && p.elapsed>.6 && !reset
      if (pulse) reset=true
      const wipe=p===guest && p.elapsed>1.2 && !wiped
      if(wipe)wiped=true
      const state=p.frame({gas:1,steer:p===host?.17:0,reset:pulse,wipe})
      assert.ok(Number.isFinite(state.x) && Number.isFinite(state.dist))
    }
    await wait(16)
  }
  assert.ok(host.state.dist>10)
  assert.ok(host.state.heading>0)
  assert.equal(guest.state.penalty,2)
  const opponent=host.rivals.find(p=>p.id===guest.id)
  assert.equal(opponent.state.penalty,2)
  assert.ok(opponent.state.wipe>1 && opponent.state.wipe<2)
  assert.equal(host.state.wipe,-1)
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

test('battle crew shares one car and separates driving from manual weapons',async t=>{
  const {client,errors}=await setup(t)
  const d=client(),g=client(),r=client()
  const {code}=await d.create({},0,true)
  await g.join(code,{})
  await r.join(code,{})
  d.crew(g.id,'invite')
  await until(()=>g.invitations[0]?.id===d.id)
  assert.ok(!g.me.driver)
  g.crew(d.id,'accept')
  await until(()=>d.me.gunner===g.id&&g.me.driver===d.id)
  g.ready();r.ready()
  await until(()=>d.canStart)
  d.start()
  const players=[d,g,r]
  await until(()=>players.every(p=>p.room.phase==='loading'))
  players.forEach(p=>p.loaded())
  await until(()=>players.every(p=>p.inRace))
  assert.equal(g.me.slot,d.me.slot)
  for(const p of players){
    assert.equal(p.rivals.length,1)
    assert.equal(p.standings.length,2)
  }
  await until(()=>g.elapsed>.1,4500)
  await until(()=>{
    d.frame({gas:1});g.frame({brake:1,reset:true});r.frame()
    return g.state.loot===ROCKET
  },7000)
  assert.equal(g.state.penalty,0)
  d.frame({gas:1,powers:ROCKET|NITRO})
  await until(()=>{g.frame();return g.state.nitro>0})
  assert.equal(g.state.loot,ROCKET)
  g.aim(1,.3,true)
  await until(()=>{d.frame();return d.state.missile>0})
  assert.equal(d.state.loot,0)
  assert.equal(d.state.aimYaw,1)
  assert.equal(r.state.incoming,0)
  g.retire()
  await until(()=>!d.me.gunner)
  d.retire();r.retire()
  await until(()=>d.room.phase==='results')
  d.rematch()
  await until(()=>g.room.phase==='lobby')
  assert.ok(!g.me.driver)
  assert.deepEqual(errors,[])
})

test('host can take a passenger seat, unpair, and retire with a departing driver',async t=>{
  const {client}=await setup(t)
  const g=client(),d=client()
  const {code}=await g.create({},0,true)
  await d.join(code,{})
  async function pair(){
    d.crew(g.id,'invite')
    await until(()=>g.invitations[0]?.id===d.id)
    g.crew(d.id,'accept')
    await until(()=>g.me.driver===d.id&&d.me.gunner===g.id)
  }
  await pair()
  g.crew(0,'unpair')
  await until(()=>!g.me.driver&&!d.me.gunner)
  await pair()
  d.ready()
  await until(()=>g.canStart)
  g.start()
  await until(()=>g.room.phase==='loading'&&d.room.phase==='loading')
  d.loaded();g.loaded()
  await until(()=>g.inRace)
  assert.equal(g.rivals.length,0)
  d.leave()
  await until(()=>g.room.phase==='results')
  assert.ok(g.me.dnf)
  g.rematch()
  await until(()=>g.room.phase==='lobby')
  assert.equal(g.driver.id,g.id)
})

test('multiple crew invitations stay separate and stale accepts cannot reverse roles',async t=>{
  const {client,errors}=await setup(t)
  const a=client(),b=client(),g=client()
  const {code}=await a.create({},0,true)
  await b.join(code,{})
  await g.join(code,{})
  a.crew(g.id,'invite')
  b.crew(g.id,'invite')
  await until(()=>g.invitations.length===2)
  g.crew(b.id,'decline')
  await until(()=>g.invitations.length===1)
  g.crew(b.id,'accept')
  await until(()=>errors.length===1)
  assert.equal(g.me.inviteTo,0)
  g.crew(a.id,'accept')
  await until(()=>a.me.gunner===g.id&&g.me.driver===a.id)
  assert.equal(g.invitations.length,0)
  assert.equal(b.me.inviteTo,0)
})
