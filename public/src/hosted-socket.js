// Browser-hosted authoritative parties over Supabase Realtime Broadcast.
// The public key grants access to broadcast channels only. No server key is used.
import {hostParties} from './party-host.js'

const URL='https://yoferepqxpkkevqveuea.supabase.co'
const KEY='sb_publishable_ve35ZTTitoiuHdWx_5RVkQ_avvYG7pH'
const uid=()=>crypto.randomUUID().replaceAll('-','')
const noop=()=>{}
class Events {
  constructor() { this.listeners=new Map() }
  on(type,fn) {
    if (!this.listeners.has(type)) this.listeners.set(type,[])
    this.listeners.get(type).push(fn)
    return this
  }
  once(type,fn) {
    const wrap=(...args)=>{ this.listeners.set(type,this.listeners.get(type).filter(x=>x!==wrap)); fn(...args) }
    return this.on(type,wrap)
  }
  emit(type,...args) { for (const fn of [...(this.listeners.get(type)||[])]) fn(...args) }
}
class LocalPeer extends Events {
  constructor(server,id,deliver) {
    super()
    this.server=server
    this.id=id
    this.deliver=deliver
    this.readyState=1
    this.bufferedAmount=0
  }
  send(data) { if (this.readyState===1) this.deliver(data) }
  ping() { if (this.id==='local') this.emit('pong'); else this.deliver({ping:true}) }
  terminate() { this.close() }
  close() {
    if (this.readyState!==1) return
    this.readyState=3
    this.server.clients.delete(this)
    this.emit('close')
  }
  receive(data) { if (this.readyState===1) this.emit('message',data,false) }
}
class LocalServer extends Events {
  constructor() { super(); this.clients=new Set() }
  connect(id,deliver) {
    const peer=new LocalPeer(this,id,deliver)
    this.clients.add(peer)
    this.emit('connection',peer)
    return peer
  }
}

export class HostedSocket {
  static hosted=true
  constructor() {
    this.readyState=0
    this.bufferedAmount=0
    this.id=uid()
    this.hostId=null
    this.peers=new Map()
    this.channels=[]
    this.out=Promise.resolve()
    this.lastHost=Date.now()
    this.onopen=this.onmessage=this.onerror=this.onclose=noop
    this._init().catch(()=>this.close())
  }
  async _init() {
    await import('../vendor/supabase-2.89.0.js')
    if (this.readyState!==0) return
    this.client=globalThis.RallySupabase.createClient(URL,KEY,{
      auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}
    })
    // Group clients with matching car, stage and battle support.
    this.lobby=await this._channel('vedants-rally-discovery-v10',m=>this._discover(m))
    if (this.readyState!==0) return
    this.readyState=1
    this.onopen()
  }
  _channel(name,receive) {
    return new Promise((resolve,reject)=>{
      const channel=this.client.channel(name,{config:{broadcast:{self:false,ack:false}}})
      this.channels.push(channel)
      channel.on('broadcast',{event:'packet'},({payload})=>{
        if (this.readyState<2 && payload && typeof payload==='object') receive(payload)
      }).subscribe(status=>{
        if (status==='SUBSCRIBED') resolve(channel)
        else if (['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(status)) {
          reject(new Error(status))
          if (this.readyState===1 && this.room===channel) this.close()
        }
      })
    })
  }
  _publish(channel,payload) {
    if (!channel || this.readyState!==1) return
    this.out=this.out.then(()=> {
      if (this.readyState===1) return channel.send({type:'broadcast',event:'packet',payload})
    }).catch(()=>{})
  }
  _discover(m) {
    if (this.hostId && m.kind==='find' && m.code===this.code && typeof m.from==='string')
      this._publish(this.lobby,{kind:'offer',to:m.from,host:this.hostId,code:this.code})
    if (!this.hostId && this.hello?.op==='join' && m.kind==='offer' &&
      m.to===this.id && m.code===this.hello.code && /^[a-f0-9]{32}$/.test(m.host) && !this.joining) {
      this.joining=true
      this._join(m.host).catch(()=>this.close())
    }
  }
  send(data) {
    if (this.readyState!==1 || typeof data!=='string') return
    if (!this.hello) {
      try { this.hello=JSON.parse(data) } catch { return this.close() }
      if (this.hello.op==='create') this._create(data)
      else if (this.hello.op==='join') {
        const find=()=>this._publish(this.lobby,{kind:'find',code:this.hello.code,from:this.id})
        find()
        this.findTimer=setInterval(find,1500)
      } else this.close()
      return
    }
    if (this.local) this.local.receive(data)
    else if (this.room) this._publish(this.room,{kind:'data',from:this.id,data})
  }
  _create(data) {
    this.hostId=uid()
    this.server=new LocalServer()
    this.dispose=hostParties(this.server,{url:location.origin,snapshotTicks:12})
    this.local=this.server.connect('local',payload=>{
      if (!this.room && typeof payload==='string') {
        const msg=JSON.parse(payload)
        if (msg.op==='welcome') {
          this.code=msg.room.code
          this._channel('vedants-rally-'+this.code+'-'+this.hostId,m=>this._receive(m))
            .then(room=>{
              if (this.readyState!==1) return
              this.room=room
              this._deliver(payload)
              this._heartbeat()
            }).catch(()=>this.close())
          return
        }
      }
      this._deliver(payload)
    })
    this.local.receive(data)
  }
  async _join(host) {
    clearInterval(this.findTimer)
    const room=await this._channel('vedants-rally-'+this.hello.code+'-'+host,m=>this._receive(m))
    if (this.readyState!==1) return
    this.room=room
    this.lastHost=Date.now()
    const hello={kind:'hello',from:this.id,data:JSON.stringify(this.hello)}
    this._publish(room,hello)
    this.joinTimer=setInterval(()=>this._publish(room,hello),850)
    this._heartbeat()
  }
  _receive(m) {
    if (this.hostId) {
      if (typeof m.from!=='string' || !/^[a-f0-9]{32}$/.test(m.from)) return
      let peer=this.peers.get(m.from)
      if (m.kind==='hello' && !peer && typeof m.data==='string' && m.data.length<2048 && this.peers.size<6) {
        peer=this.server.connect(m.from,payload=>{
          if (ArrayBuffer.isView(payload)) {
            // The simulation sends the same full frame to every peer.
            if (this.lastPacket===payload) return
            this.lastPacket=payload
            queueMicrotask(()=>{ this.lastPacket=null })
            this._publish(this.room,{kind:'frame',data:Array.from(payload)})
          } else {
            if(typeof payload==='string'&&/^\{"op":"(?:welcome|challenge|error)"/.test(payload)){
              peer.reply=payload
            }
            this._publish(this.room,{kind:payload?.ping?'ping':'data',to:m.from,data:payload?.ping?null:payload})
          }
        })
        this.peers.set(m.from,peer)
        peer.once('close',()=>this.peers.delete(m.from))
        peer.receive(m.data)
      } else if(peer && m.kind==='hello' && peer.reply) {
        this._publish(this.room,{kind:'data',to:m.from,data:peer.reply})
      } else if (peer && m.kind==='data' && typeof m.data==='string' && m.data.length<2048) peer.receive(m.data)
      else if (peer && m.kind==='pong') peer.emit('pong')
      else if (peer && m.kind==='leave') peer.close()
    } else if (m.kind==='closed') this.close()
    else if (m.kind==='frame' && Array.isArray(m.data)) {
      this.lastHost=Date.now()
      this._deliver(m.data)
    } else if (m.to===this.id) {
      this.lastHost=Date.now()
      if (m.kind==='ping') this._publish(this.room,{kind:'pong',from:this.id})
      else if (m.kind==='data'){
        clearInterval(this.joinTimer)
        this._deliver(m.data)
      }
    } else if (m.kind==='alive') this.lastHost=Date.now()
  }
  _deliver(payload) {
    if (this.readyState!==1) return
    const data=Array.isArray(payload) || ArrayBuffer.isView(payload) ? new Float32Array(payload).buffer : payload
    this.onmessage({data})
  }
  _heartbeat() {
    this.beat=setInterval(()=>{
      if (this.hostId) this._publish(this.room,{kind:'alive'})
      else if (Date.now()-this.lastHost>30000) this.close()
    },5000)
  }
  close() {
    if (this.readyState>=2) return
    // Send the departure before removing the channel.
    const room=this.room, client=this.client
    if (room && this.readyState===1) {
      const payload=this.hostId?{kind:'closed'}:{kind:'leave',from:this.id}
      room.send({type:'broadcast',event:'packet',payload}).catch(()=>{})
    }
    this.readyState=3
    clearInterval(this.findTimer)
    clearInterval(this.beat)
    clearInterval(this.joinTimer)
    for (const peer of [...this.peers.values()]) peer.close()
    this.local?.close()
    this.dispose?.()
    if (client) setTimeout(()=>{
      client.removeAllChannels().catch(()=>{})
      client.realtime.disconnect()
    },250)
    this.onclose()
  }
}
