// Network play. Reliable messages manage the room, while compact binary frames
// carry authoritative cars. Only controls travel from a driver to the server.
import {DT, makeTrack, spawn, step} from './physics.js'
import {HostedSocket} from './hosted-socket.js'

const TICK=DT*1000
const maxLead=Math.round(500/TICK) // same horizon as the server's input timeout
const noop=()=>{}
const now=()=>performance.now()
const discrete=new Set(['car','gear','hits','penalty','finished','armor','kos','pickups','nextBattery',
  'boostType','loot','slot','gunX','gunY','gunZ','attacker','impactSpeed','launchDist','launchLane','mineDist','mineLane'])
const axes=['x','y','z','heading']
const neutral=()=>({gas:0,brake:0,steer:0,handbrake:false,assist:true,reset:false})
const quantize=x=>Math.round((Number(x)||0)*255)/255
function apply(c,gas,brake,steer,flags) {
  c.gas=gas; c.brake=brake; c.steer=steer
  c.handbrake=!!(flags&1); c.assist=!!(flags&2); c.reset=!!(flags&4); c.wipe=!!(flags&128)
  c.powers=(flags>>3)&15
}
function rank(a,b) {
  if (a.dnf !== b.dnf) return a.dnf ? 1 : -1
  if (a.time != null || b.time != null)
    return (a.time ?? Infinity)-(b.time ?? Infinity) || a.id-b.id
  return b.progress-a.progress || a.id-b.id
}

export class Party {
  constructor({onRoom=noop,onError=noop,onClose=noop,
    origin=globalThis.location?.origin, WebSocket=globalThis.WebSocket}={}) {
    this.onRoom=onRoom
    this.onClose=onClose
    this.onError=onError
    this.origin=origin
    const local = /^(localhost|127\.0\.0\.1|\[::1\]|192\.168\..*|10\..*|172\.(1[6-9]|2\d|3[01])\..*)$/.test(globalThis.location?.hostname || '')
    this.Socket=local || !globalThis.location ? WebSocket : HostedSocket
    this._clear()
  }

  get connected() { return !!this.room && this.ws?.readyState===1 }
  get host() { return this.id!==null && this.room?.host===this.id }
  get canStart() {
    return this.host && this.room.phase==='lobby' && this.room.players.length>=2 &&
      this.room.players.every(p=>p.ready)
  }
  get inRace() { return this.room?.phase==='race' }
  get elapsed() {
    if (this.me?.time != null) return this.me.rawTime
    if (this.me?.dnf) return this.state?.time || 0
    return this.inRace ? Math.max(-3,(now()+this._offset-this.room.startAt)/1000) : 0
  }
  get remaining() {
    return this.inRace ? Math.max(0,(this.room.endAt-now()-this._offset)/1000) : 0
  }
  get driver(){return this.room.players.find(m=>m.id===this.me.driver)||this.me}
  get standings() { return this.room ? this.room.players.filter(m=>!m.driver).sort(rank) : [] }
  get invitations(){return this.room.players.filter(m=>m.inviteTo===this.id)}
  crew(id,action){this._send({op:'crew',id,action})}
  aim(yaw,pitch,fire){
    const stamp=now()
    const unchanged=this.lastYaw===yaw&&this.lastPitch===pitch
    if(!fire&&stamp-this.lastAim<(unchanged?500:50))return
    this.lastYaw=yaw;this.lastPitch=pitch
    this.lastAim=stamp
    this._send({op:'aim',round:this.room.round,yaw,pitch,fire})
  }

  create({name='Driver',car=0,paint=0,owned=[0],builds=[],boost=1,license}={},stage=0,battle=false) {
    return this._open({op:'create',name,car,paint,owned,builds,boost,proof:license?.proof,stage,battle},license)
  }
  join(code,{name='Driver',car=0,paint=0,owned=[0],builds=[],boost=1,license}={}) {
    code=String(code).trim()
    if (!/^\d{6}$/.test(code)) return Promise.reject(new Error('Enter a six-digit party code.'))
    return this._open({op:'join',name,car,paint,owned,builds,boost,proof:license?.proof,code},license)
  }
  update({name,car,paint}) { this._send({op:'update',name,car,paint}) }
  stage(stage) { this._send({op:'stage',stage}) }
  mode(battle) { this._send({op:'mode',battle}) }
  ready(ready=!this.me?.ready) { this._send({op:'ready',ready}) }
  start() { this._send({op:'start'}) }
  loaded(round=this.room?.round) { this._send({op:'loaded',round}) }
  cancel(round=this.room?.round) { this._send({op:'cancel',round}) }
  retire() { this._send({op:'retire',round:this.room?.round}) }
  rematch() { this._send({op:'rematch'}) }
  leave() {
    this._reject?.(new Error('Connection cancelled.'))
    const ws=this.ws
    this._clear()
    if (ws && ws.readyState<2) ws.close()
  }

  _clear() {
    clearTimeout(this._timer)
    clearTimeout(this._sync)
    this._reject=this.ws=this.room=this.id=this.me=this.track=this.state=null
    this.link=''
    this.rivals=[]
    this.ping=this._offset=0
    this._samples=[]
    this._pending=[]
    this._actors=new Map()
  }

  _send(msg) {
    if (this.ws?.readyState===1) this.ws.send(JSON.stringify(msg))
  }

  _open(hello,license) {
    this.leave()
    return new Promise((resolve,reject)=>{
      if (!this.Socket || !this.origin) return reject(new Error('Open this game through its local server.'))
      const socket=this.ws=new this.Socket(this.origin.replace(/^http/,'ws')+'/party')
      this._reject=reject
      const fail=message=>{
        if (socket!==this.ws) return
        const joined=!!this.room
        this._clear()
        if (socket.readyState<2) socket.close()
        if (joined) this.onClose(message)
        else reject(new Error(message))
      }
      this._timer=setTimeout(()=>fail(this.Socket.hosted ? 'Party service timed out. Check your connection or request a new invite.' : 'Connection timed out. Check that the local server is running.'),this.Socket.hosted?15_000:8_000)
      socket.binaryType='arraybuffer'
      socket.onopen=()=>{ if (socket===this.ws) this._send({...hello,t:now()}) }
      socket.onerror=noop // The close event also covers failed handshakes.
      socket.onclose=()=>fail(this.Socket.hosted ? 'Party connection lost. The host may have left or the service disconnected. Rejoin or create a new party.' : 'Party connection lost. Check your Wi-Fi connection and rejoin.')
      socket.onmessage=({data})=>{
        if (socket!==this.ws) return
        if (typeof data!=='string') return this._snapshot(new Float32Array(data))
        const m=JSON.parse(data)
        switch(m.op) {
          case 'challenge':
            if(license&&typeof m.nonce==='string'&&m.nonce.length===36)
              license.answer(m.nonce).then(answer=>{if(socket===this.ws)this._send({op:'answer',answer})})
            break
          case 'welcome':
            if(this.room)return
            clearTimeout(this._timer)
            this._reject=null
            this.id=m.id
            this.link=m.link
            this._sampleClock(m)
            this._scheduleSync()
            resolve(m.room)
            this._room(m.room)
            break
          case 'room': this._room(m.room); break
          case 'sync': this._sampleClock(m); break
          case 'error':
            if (this.room) this.onError(m.message)
            else fail(m.message)
            break
        }
      }
    })
  }

  _scheduleSync() {
    this._sync=setTimeout(()=>{
      this._send({op:'sync',t:now()})
      this._scheduleSync()
    },this._samples.length<4 ? 180 : 2_500)
  }

  _sampleClock(m) {
    // Estimate relative monotonic clock origins using the least congested
    // round trip. Clock changes on either computer do not affect a race.
    const receipt=now(), rtt=receipt-m.t
    const offset=m.at-(receipt+m.t)/2
    this._samples.push({rtt,offset})
    if (this._samples.length>12) this._samples.shift()
    const best=this._samples.reduce((a,b)=>a.rtt<b.rtt?a:b)
    this._offset+= (best.offset-this._offset)*(this.inRace?.15:1)
    this.ping=Math.round(rtt)
  }

  _room(next) {
    const previous=this.room
    this.room=next
    this.me=next.players.find(p=>p.id===this.id)
    if (next.phase==='lobby') {
      this.track=this.state=null
      this.rivals=[]
      this._actors.clear()
    } else {
      if (previous?.round!==next.round) this._grid()
      if (next.phase==='race' && previous?.phase!=='race') {
        // Keep a fixed horizon for this run so occasional ping spikes do not
        // alter an opponent's apparent speed relative to the local driver.
        this._lead=next.buffer+Math.ceil((70+Math.min(120,this.ping*.7))/TICK)
      }
      let refresh=false
      for (const m of next.players) {
        const a=this._actors.get(m.id)
        if (a && (m.dnf || m.time!=null || !m.connected)) { this._actors.delete(m.id); refresh=true }
      }
      if (refresh) this.rivals=[...this._actors.values()]
      if (this.me.time!=null || this.me.dnf) {
        Object.assign(this.state,this._auth)
        if (this.me.time!=null) {
          this.state.time=this.me.rawTime
          this.state.penalty=this.me.penalty
          this.state.finished=1
        }
      }
    }
    this.onRoom(next)
  }

  _grid() {
    this.track=makeTrack(this.room.stage,this.room.battle)
    const d=this.driver
    this.state=spawn(this.track,d.car,d.slot,true,d.build)
    this.state.boostType=d.boost
    this.state.manual=d.gunner?1:0
    this._auth={...this.state}
    this._pred={...this.state}
    this._keys=Object.keys(this.state)
    this._command=neutral()
    this._input=neutral()
    this._lastCmd=this._lastFrame=null
    this.lastAim=this._lastSend=-Infinity
    this._frameTick=this._authTick=this._seq=0
    this._pending=[]
    this._error={x:0,y:0,z:0,heading:0}
    this._actors.clear()
    for (const {id,car,paint,name,slot,boost,build} of this.room.players) {
      if (id===d.id||this.room.players.some(m=>m.id===id&&m.driver)) continue
      const state=spawn(this.track,car,slot,true,build)
      state.boostType=boost
      const history=Array.from({length:4},()=>({tick:0,state:{...state}}))
      this._actors.set(id,{id,car,paint,name,state,history,command:neutral(),
        ahead:{tick:0,state:{...state}}, next:{tick:0,state:{...state}}})
    }
    this.rivals=[...this._actors.values()]
  }

  _snapshot(packet) {
    if (!this.inRace || packet[0]!==this.room.round || packet[2]!==this._keys.length) return
    const tick=packet[1]
    this._authTick=tick
    let i=4
    for (let j=0;j<packet[3];j++) {
      const id=packet[i++], ack=packet[i++]
      const gas=packet[i++],brake=packet[i++],steer=packet[i++],flags=packet[i++]
      const m=this.room.players.find(p=>p.id===id)
      let dest,actor
      if (id===this.driver.id) {
        apply(this._command,gas,brake,steer,flags)
        while (this._pending.length && this._pending[0].seq<=ack) this._pending.shift()
        dest=this._auth
      } else {
        actor=this._actors.get(id)
        if (!actor) { i+=this._keys.length; continue }
        const item=actor.history.shift()
        actor.history.push(item)
        item.tick=tick+this._lead
        dest=item.state
      }
      for (const k of this._keys) dest[k]=packet[i++]
      m.progress=dest.dist
      m.penalty=dest.penalty
      if(this.room.battle)m.kos=dest.kos
      if (actor && !dest.finished) {
        // Project each sample forward using the driver's actual inputs, then
        // interpolate these samples. Otherwise every close race appears to be
        // led by the local predicted car by roughly a car length at speed.
        const c=actor.command
        apply(c,gas,brake,steer,flags)
        for (let ahead=0;ahead<this._lead;ahead++) step(this.track,dest,c)
      }
    }
  }

  _controls(input,tick,stamp) {
    const gas=quantize(input.gas), brake=quantize(input.brake), steer=quantize(input.steer)
    const powers=this.elapsed>=0 ? input.powers&(this.room.battle&&!this.me.gunner?3:1) : 0
    const flags=(input.handbrake?1:0)|(input.assist!==false?2:0)|(input.reset?4:0)|(powers<<3)|(input.wipe?128:0)
    const prev=this._lastCmd, age=stamp-this._lastSend
    const changed=!prev || gas!==prev.gas || brake!==prev.brake || steer!==prev.steer || flags!==prev.flags
    const driftInput=prev && ((flags^prev.flags)&1 || steer*prev.steer<0)
    const interval=this.Socket.hosted?50:18
    if (!powers && !input.reset && !input.wipe && !driftInput && age<(changed?interval:100)) return
    const cmd={op:'input',round:this.room.round,seq:++this._seq,tick,gas,brake,steer,flags}
    const pending=this._pending, last=pending[pending.length-1]
    if (last?.tick===tick) {
      cmd.flags |= last.flags&252
      pending[pending.length-1]=cmd
    } else pending.push(cmd)
    this._send(cmd)
    this._lastCmd=cmd
    this._lastSend=stamp
  }

  _predict(target,delta) {
    // Rebuild at most 500 ms from a full snapshot. Replaying the short list of
    // unacknowledged controls makes steering immediate even with LAN jitter.
    const sim=this._pred, c=this._input, pending=this._pending
    Object.assign(sim,this._auth)
    Object.assign(c,this._command)
    let i=0
    for (let tick=this._authTick+1;tick<=target;tick++) {
      while (i<pending.length && pending[i].tick<=tick) {
        const m=pending[i++]
        apply(c,m.gas,m.brake,m.steer,m.flags)
      }
      step(this.track,sim,c)
      c.reset=c.wipe=false
      c.powers=0
      if (tick===this._frameTick) {
        const snap=Math.abs(this.state.x-sim.x)+Math.abs(this.state.z-sim.z)>3 ||
          Math.abs(this.state.heading-sim.heading)>.6 || this.state.penalty!==sim.penalty
        for (const k of axes) this._error[k]=snap?0:this.state[k]-sim[k]
      }
    }
    Object.assign(this.state,sim)
    const decay=Math.exp(-delta*.025)
    for (const k of axes) {
      this._error[k]*=decay
      this.state[k]+=this._error[k]
    }
    this._frameTick=target
  }

  _interpolate(target) {
    for (const a of this.rivals) {
      const h=a.history
      let i=1
      while (i<h.length-1 && h[i].tick<target) i++
      let left=h[i-1], right=h[i]
      if (target>right.tick && !right.state.finished) {
        // A delayed frame or packet can empty the interpolation window. Use
        // the last known controls briefly instead of freezing and teleporting.
        const extra=Math.min(maxLead-this._lead,Math.floor(target-right.tick))
        left=a.ahead
        left.tick=right.tick+extra
        Object.assign(left.state,right.state)
        for (let j=0;j<extra;j++) step(this.track,left.state,a.command)
        right=a.next
        right.tick=left.tick+1
        Object.assign(right.state,left.state)
        step(this.track,right.state,a.command)
      }
      const f=Math.max(0,Math.min(1,(target-left.tick)/Math.max(1,right.tick-left.tick)))
      if ((left.state.crashLeft && !right.state.crashLeft) || left.state.penalty!==right.state.penalty) {
        Object.assign(a.state,right.state)
        continue
      }
      for (const k of this._keys) {
        const x=left.state[k], y=right.state[k]
        a.state[k]=discrete.has(k)?y:x+(y-x)*f
      }
    }
  }

  // Call once per rendered frame, including during the starting countdown.
  // All returned objects are stable until the next party race.
  frame(input={}) {
    if (!this.inRace) return this.state
    const stamp=now(), delta=this._lastFrame===null ? 0 : stamp-this._lastFrame
    this._lastFrame=stamp
    const t=Math.max(0,(stamp+this._offset-this.room.startAt)/TICK)
    const target=Math.max(this._authTick,this._frameTick,Math.min(Math.floor(t),this._authTick+maxLead))
    if (this.me.time==null && !this.me.dnf) {
      if(!this.me.driver)this._controls(input,target+1,stamp)
      this._predict(target,delta)
    }
    this._interpolate(t)
    return this.state
  }
}
