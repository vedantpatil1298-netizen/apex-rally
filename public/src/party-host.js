// All timing, car movement, penalties and finish positions are owned here.
// The browser only submits controls, never positions or claimed completion times.
const randomInt = (min,max) => { const n=new Uint32Array(1); crypto.getRandomValues(n); return min + n[0] % (max-min) }
import {validBuild} from './tuning.js'
import { cars, paints, stages, clamp } from './data.js'
import { DT, makeTrack, spawn, step, resolveCollisions } from './physics.js'
import {verify} from './license.js'
import { resolveBattle } from './battle.js'

export const LIMIT = 6
const TICK = DT * 1000
const SNAPSHOT_TICKS = Math.round(50 / TICK)
const BUFFER = Math.round(60 / TICK) // modest Wi-Fi jitter buffer, not client input lag
const MAX_RUN = 600_000
const GRACE = 90_000
const clock = () => performance.now()
const valid = (value,list) => Number.isInteger(value) && value >= 0 && value < list.length
const connected = room => room.peers.filter(p=>p.member.connected)
const running = m => m.connected && !m.dnf && m.time == null

function driverName(text,room,id) {
  const base = Array.from(String(text || '').normalize('NFKC')
    .replace(/[^\p{L}\p{M}\p{N} ._-]/gu,'').trim().replace(/ +/g,' ')).slice(0,16)
  if (!base.length) base.push(...'Driver')
  let name = base.join('')
  for (let n=2; room.peers.some(p=>p.member.id !== id &&
    p.member.name.toLowerCase() === name.toLowerCase()); n++) {
    const suffix = ' ' + n
    name = base.slice(0,16-suffix.length).join('') + suffix
  }
  return name
}

function roomData(room) {
  const {code, host, stage, phase, startAt, endAt, round} = room
  return {code, host, stage, phase, startAt, endAt, round, battle:room.battle, buffer:BUFFER,
    players:room.peers.map(peer=>peer.member)}
}

function send(ws,payload) {
  if (ws.readyState !== 1) return
  // Slow clients can skip a full snapshot. They never need a chain of deltas.
  if (ws.bufferedAmount > 256*1024) return ws.terminate()
  if (typeof payload !== 'string' && ws.bufferedAmount > 24*1024) return
  ws.send(payload)
}
const fail = (ws,message) => send(ws, JSON.stringify({op:'error',message}))
function broadcast(room,except=null) {
  const json = JSON.stringify({op:'room',room:roomData(room)})
  for (const p of room.peers) if (p.member.connected && p !== except) send(p.ws,json)
}

function stopActivity(room) {
  clearInterval(room.loop)
  clearTimeout(room.loading)
  room.track = room.field = room.loop = room.loading = room.packet = null
}

function clearInvites(room,p){
  for(const q of room.peers){
    if(q===p||q.member.inviteTo===p.member.id)q.member.inviteTo=0
  }
}
function unpair(room,p){
  clearInvites(room,p)
  for(const q of room.peers){
    if(q===p||q.member.driver===p.member.id||q.member.gunner===p.member.id){
      q.member.driver=q.member.gunner=0
      q.member.ready=q.member.id===room.host
    }
  }
}
function lobby(room,reason) {
  stopActivity(room)
  room.phase = 'lobby'
  room.startAt = room.endAt = 0
  for(const p of room.peers)if(!p.member.connected||p.member.dnf)unpair(room,p)
  room.peers = connected(room)
  for (const p of room.peers) {
    Object.assign(p.member,{inviteTo:0,slot:0,ready:p.member.id === room.host,loaded:false,
      time:null,rawTime:null,penalty:0,progress:0,dnf:false,kos:0})
    p.sim = p.queue = null
  }
  broadcast(room)
  if (reason) for (const p of room.peers) fail(p.ws,reason)
}

function prepare(room) {
  room.phase = 'loading'
  room.round++
  room.drivers=room.peers.filter(p=>!p.member.driver)
  room.drivers.forEach((p,i)=>{p.member.slot=i+1})
  for(const p of room.peers){
    p.member.offer=0
    if(p.member.driver)p.member.slot=room.drivers.find(d=>d.member.id===p.member.driver).member.slot
  }
  room.loading = setTimeout(()=>lobby(room,'Loading timed out. Start again when all drivers are ready.'),60_000)
  broadcast(room)
}

function arm(room) {
  clearTimeout(room.loading)
  room.track = makeTrack(room.stage,room.battle)
  for (const p of room.drivers) {
    p.sim = spawn(room.track,p.member.car,p.member.slot,true,p.member.build)
    p.sim.boostType=p.member.boost
    p.command = { gas:0, brake:0, steer:0, handbrake:false, assist:true, reset:false }
    p.queue = []
    p.ack = p.seq = p.lastInput = 0
  }
  room.field=room.drivers.map(p=>p.sim)
  for(const d of room.drivers){
    d.gunner=room.peers.find(p=>p.member.driver===d.member.id)
    d.sim.manual=d.gunner?1:0
    d.aim={yaw:0,pitch:0,fire:false}
  }
  room.phase = 'race'
  room.tick = room.sentTick = 0
  room.keys = Object.keys(room.drivers[0].sim)
  room.packet = new Float32Array(4 + room.drivers.length * (6 + room.keys.length))
  room.startAt = clock() + 3000
  room.endAt = room.startAt + MAX_RUN
  broadcast(room)
  room.loop = setInterval(()=>advance(room),TICK)
}

function acceptInput(p,m) {
  const r=p.room
  if (r.phase !== 'race' || m.round !== r.round || !running(p.member)) return
  if (!Number.isInteger(m.seq) || m.seq <= p.seq || m.seq > 10_000_000 ||
      !Number.isSafeInteger(m.tick) || !Number.isInteger(m.flags) ||
      !Number.isFinite(m.steer) || !Number.isFinite(m.gas) || !Number.isFinite(m.brake)) return

  const q=p.queue, latest=q[q.length-1]
  // A packet may control future ticks within the buffer only. It cannot rewind.
  const tick=clamp(m.tick,latest?.tick ?? r.tick+1,r.tick+BUFFER+3)
  p.seq=m.seq
  const cmd = {tick,seq:m.seq,gas:clamp(m.gas,0,1),brake:clamp(m.brake,0,1),
    steer:clamp(m.steer,-1,1),handbrake:!!(m.flags & 1),assist:!!(m.flags & 2),
    wipe:!!(m.flags & 128),reset:!!(m.flags & 4),powers:(m.flags>>3)&(r.battle?3:1)}
  if (latest?.tick === tick) {
    cmd.reset ||= latest.reset
    cmd.wipe ||= latest.wipe
    cmd.powers |= latest.powers
    q[q.length-1] = cmd
  } else q.push(cmd)
}

function drive(p,r) {
  const q = p.queue
  while (q.length && q[0].tick <= r.tick) {
    p.command = q.shift()
    p.ack = p.command.seq
    p.lastInput = r.tick
  }
  const c=p.command
  // A backgrounded tab must not keep racing on a stuck throttle.
  if ((r.tick-p.lastInput)*TICK > 500) {
    c.gas=c.brake=c.steer=0
    c.handbrake=false
  }
  if(p.gunner){
    const s=p.sim
    s.aimYaw=p.aim.yaw;s.aimPitch=p.aim.pitch
    c.powers=(c.powers&1)|(p.aim.fire?2:0)
    p.aim.fire=false
  }
  step(r.track,p.sim,c)
  c.reset=c.wipe=false
  c.powers=0
  const m=p.member
  m.progress=p.sim.dist
  m.penalty=p.sim.penalty
  if (!p.sim.finished) return false
  m.rawTime=p.sim.time
  m.time=m.rawTime+m.penalty
  r.endAt=Math.min(r.endAt, r.startAt + r.tick*TICK + GRACE)
  return true
}

function snapshot(r) {
  // Reuse a single buffer. Header and each actor are
  // mirrored by Party._snapshot. The field order comes from shared spawn().
  const a=r.packet
  a[0]=r.round; a[1]=r.tick; a[2]=r.keys.length; a[3]=r.drivers.length
  let i=4
  for (const p of r.drivers) {
    const c=p.command
    a[i++]=p.member.id
    a[i++]=p.ack
    a[i++]=c.gas
    a[i++]=c.brake
    a[i++]=c.steer
    a[i++]=(c.handbrake?1:0)|(c.assist?2:0)
    for(const k of r.keys) a[i++]=p.sim[k]
  }
  for (const p of r.peers) if (p.member.connected) send(p.ws,a)
  r.sentTick=r.tick
}

function copyResult(p){
  if(!p.gunner||!running(p.gunner.member))return
  for(const key of ['progress','time','rawTime','penalty','dnf','kos'])p.gunner.member[key]=p.member[key]
}
function releaseSeat(r,p){
  if(p.member.driver){
    const d=r.drivers.find(q=>q.member.id===p.member.driver)
    d.gunner=null;d.member.gunner=0;d.sim.manual=0;d.sim.machineGun=0
  }else{
    p.sim.finished=1
    copyResult(p)
  }
}
function refreshRace(r) {
  if (!r.peers.some(p=>running(p.member))) {
    r.phase='results'
    stopActivity(r)
  }
  broadcast(r)
}

function advance(r) {
  const now=clock()
  const due=Math.floor((now-r.startAt)/TICK)-BUFFER
  if (due <= r.tick) return
  // After a busy host stalls, coalesce catch-up work into one visible frame
  // instead of streaming a burst of out-of-date car positions. Bound it for
  // the case where the host machine was asleep for an extended period.
  const stop=Math.min(due,r.tick+Math.round(3000/TICK))
  let changed=false
  while (r.tick < stop) {
    ++r.tick
    for (const p of r.drivers) if (running(p.member)) changed=drive(p,r) || changed
    resolveCollisions(r.track,r.field)
    if(r.battle){
      resolveBattle(r.field,r.track,DT)
      for(const p of r.drivers){
        p.member.kos=p.sim.kos
        if(p.gunner)copyResult(p)
      }
    }
  }
  if (now >= r.endAt + BUFFER*TICK) {
    for (const p of r.peers) if (running(p.member)) p.member.dnf=true
    changed=true
  }
  if (changed || r.tick-r.sentTick >= (r.snapshotTicks || SNAPSHOT_TICKS)) snapshot(r)
  if (changed) refreshRace(r)
}

export function hostParties(wss,info) {
  const rooms=new Map()

  function enter(p,m,authorized=false) {
    p.builds=cars.map((_,i)=>validBuild(m.builds?.[i]))
    p.owned=Array.isArray(m.owned)?m.owned:[0]
    if(!authorized)p.owned=p.owned.filter(i=>i!==8)
    if(!p.owned.includes(m.car))return fail(p.ws,'Choose a car from your garage.')
    const ws=p.ws
    if (!valid(m.car,cars) || !valid(m.paint,paints) || typeof m.name !== 'string')
      return fail(ws,'Choose a driver and a car first.')
    let room
    if (m.op === 'create') {
      if (rooms.size >= 32) return fail(ws,'All party slots are in use. Try again later.')
      if (!valid(m.stage,stages)) return fail(ws,'Choose a valid stage.')
      let code
      do { code=String(randomInt(100000,1000000)) } while (rooms.has(code))
      room={snapshotTicks:info.snapshotTicks,code,phase:'lobby',stage:m.stage,battle:m.battle===true,peers:[],host:1,nextId:1,round:0,startAt:0,endAt:0}
      rooms.set(code,room)
    } else {
      room=rooms.get(m.code)
      if (!room) return fail(ws,'Party not found. Check the code or ask for a new link.')
      if (room.phase !== 'lobby') return fail(ws,'This party is racing. Join when the host returns to the lobby.')
      if (room.peers.length >= LIMIT) return fail(ws,'Party full. Up to six drivers can race together.')
    }
    p.room=room
    const id=room.nextId++
    p.member={id,build:p.builds[m.car],boost:[1,4,32].includes(m.boost)?m.boost:1,name:driverName(m.name,room,id),car:m.car,paint:m.paint,connected:true,
      inviteTo:0,slot:0,ready:id===room.host,loaded:false,progress:0,rawTime:null,penalty:0,time:null,dnf:false,kos:0}
    room.peers.push(p)
    const link=(info.lan || info.url) + '/?party=' + room.code
    send(ws,JSON.stringify({op:'welcome',id,link,room:roomData(room),at:clock(),t:m.t}))
    broadcast(room,p)
  }

  function command(p,m) {
    const ws=p.ws
    if (!p.room) {
      if(p.pending){
        if(m.op!=='answer'||p.checking)return
        p.checking=true
        verify(p.pending.proof,p.nonce,m.answer).then(ok=>{
          if(ws.readyState!==1)return
          if(!ok)return fail(ws,'Session expired. Sign in again.')
          enter(p,p.pending,true)
          p.pending=null
        })
        return
      }
      if (m.op !== 'create' && m.op !== 'join') return fail(ws,'Create or join a party first.')
      if(m.proof){
        p.pending=m
        p.nonce=crypto.randomUUID()
        return send(ws,JSON.stringify({op:'challenge',nonce:p.nonce}))
      }
      return enter(p,m)
    }
    const r=p.room, me=p.member, host=r.host===me.id
    if (m.op === 'sync' && Number.isFinite(m.t)) {
      send(ws,JSON.stringify({op:'sync',t:m.t,at:clock()}))
      return
    }
    if(m.op==='aim'){
      if(r.phase!=='race'||m.round!==r.round||!me.driver||!running(me)||!Number.isFinite(m.yaw)||!Number.isFinite(m.pitch))return
      const d=r.drivers[me.slot-1]
      if(d.gunner!==p||!running(d.member)||d.aim.fire)return
      d.aim.yaw=clamp(m.yaw,-Math.PI,Math.PI)
      d.aim.pitch=clamp(m.pitch,-1.1,.75)
      if(m.fire===true&&r.tick>0)d.aim.fire=true
      return
    }
    if (m.op === 'input') return me.driver?undefined:acceptInput(p,m)
    if (m.op === 'loaded' && r.phase === 'loading' && m.round === r.round) {
      if (me.loaded) return
      me.loaded=true
      if (r.peers.every(q=>q.member.loaded)) return arm(r)
      return broadcast(r)
    }
    if (m.op === 'cancel' && r.phase==='loading' && m.round===r.round)
      return lobby(r,'A driver could not load the stage. Try again.')
    if (m.op === 'retire' && r.phase==='race' && m.round===r.round && running(me)) {
      me.dnf=true
      releaseSeat(r,p)
      return refreshRace(r)
    }
    if (m.op === 'rematch' && r.phase==='results' && host) return lobby(r)
    // Ignore duplicate clicks and delayed loading callbacks for an old round.
    if (m.op==='loaded' || m.op==='cancel' || m.op==='retire' ||
        (m.op==='rematch' && r.phase==='lobby') ||
        (m.op==='start' && host && r.phase==='loading')) return
    if (r.phase !== 'lobby') return fail(ws,'Wait until the party returns to the lobby.')
    switch(m.op) {
      case 'crew':{
        if(!r.battle)return
        if(m.action==='unpair'){unpair(r,p);break}
        if(m.action==='cancel'){
          if(me.inviteTo===m.id)me.inviteTo=0
          break
        }
        const other=r.peers.find(q=>q.member.id===m.id)
        if(!other||other===p||me.driver||me.gunner||other.member.driver||other.member.gunner){
          broadcast(r)
          return fail(ws,'That seat is no longer available.')
        }
        if(m.action==='invite'){
          if(other.member.inviteTo===me.id)return broadcast(r)
          if(me.inviteTo&&me.inviteTo!==m.id)return fail(ws,'Cancel your current invitation first.')
          me.inviteTo=m.id
          if(m.id!==r.host)other.member.ready=false
        }else if(m.action==='accept'||m.action==='decline'){
          if(other.member.inviteTo!==me.id){
            broadcast(r)
            return fail(ws,'That invitation has been withdrawn.')
          }
          if(m.action==='decline')other.member.inviteTo=0
          else{
            unpair(r,p);unpair(r,other)
            me.driver=m.id;other.member.gunner=me.id
          }
        }else return
        break
      }
      case 'mode':
        if(!host || typeof m.battle!=='boolean')return fail(ws,'Only the host can choose the race mode.')
        if(m.battle===r.battle)return
        r.battle=m.battle
        for(const q of r.peers)unpair(r,q)
        break
      case 'stage':
        if (!host || !valid(m.stage,stages)) return fail(ws,'Only the host can choose the stage.')
        if (m.stage===r.stage) return
        r.stage=m.stage
        for (const q of r.peers) q.member.ready=q===p
        break
      case 'update': {
        const {car,paint,name}=me
        if (typeof m.name === 'string') me.name=driverName(m.name,r,me.id)
        if (valid(m.car,cars) && me.car!==m.car) {
          if(!p.owned.includes(m.car))return fail(ws,'Buy this car in My Garage first.')
          me.car=m.car
          me.build=p.builds[m.car]
          me.ready=host
        }
        if (valid(m.paint,paints)) me.paint=m.paint
        if (car===me.car && paint===me.paint && name===me.name) return
        break
      }
      case 'ready':
        if (host || typeof m.ready !== 'boolean' || me.ready===m.ready) return
        me.ready=m.ready
        break
      case 'start':
        if (!host) return fail(ws,'Only the host can start the race.')
        if (r.peers.length<2) return fail(ws,'Invite another driver to start.')
        if (!r.peers.every(q=>q.member.ready)) return fail(ws,'Wait for everyone to get ready.')
        return prepare(r)
      default: return fail(ws,'Unknown party action.')
    }
    broadcast(r)
  }

  function depart(p) {
    const r=p.room
    if (!r || !rooms.has(r.code) || !p.member.connected) return
    p.member.connected=false
    if (p.member.time==null) p.member.dnf=true
    if(r.phase==='race')releaseSeat(r,p)
    else if(r.phase==='lobby')unpair(r,p)
    const remaining=connected(r)
    if (!remaining.length) {
      stopActivity(r)
      rooms.delete(r.code)
      return
    }
    if (r.host===p.member.id) {
      r.host=remaining[0].member.id
      remaining[0].member.ready=true
    }
    if (r.phase==='lobby') r.peers=remaining
    if (r.phase==='loading') return lobby(r,'A driver left before the start. Ready up to try again.')
    if (r.phase==='race') return refreshRace(r)
    broadcast(r)
  }

  wss.on('connection',ws=>{
    const p={ws,room:null}
    ws.on('error',()=>ws.terminate())
    ws.on('close',()=>depart(p))
    ws.lastSeen=clock()
    ws.on('pong',()=>{ws.lastSeen=clock()})
    const handshake=setTimeout(()=>{ if (!p.room) ws.terminate() },10_000)
    ws.once('close',()=>clearTimeout(handshake))
    let allowance=40, last=clock()
    ws.on('message',(data,binary)=>{
      const now=clock()
      allowance=Math.min(40,allowance+(now-last)*.09)-1
      last=now
      if (allowance<0 || binary) return ws.close(1008,'Invalid traffic')
      let m
      try { m=JSON.parse(data.toString()) } catch { return ws.close(1007,'Invalid JSON') }
      if (!m || typeof m.op!=='string') return ws.close(1008,'Invalid command')
      command(p,m)
    })
  })
  const heartbeat=setInterval(()=>{
    const now=clock()
    for (const ws of wss.clients) {
      if (now-ws.lastSeen > 25_000) ws.terminate()
      else if (ws.readyState===1) ws.ping()
    }
  },8000)
  return () => {
    clearInterval(heartbeat)
    for (const room of rooms.values()) stopActivity(room)
    rooms.clear()
  }
}
