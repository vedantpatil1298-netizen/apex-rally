import {CrashReplay} from './replay.js'
import {nextCall} from './pace.js'
import {makeTrack,step,spawn,DT,resolveCollisions} from './physics.js'
import {cars,clamp,timeText,km} from './data.js'
import {icon,square,esc} from './ui.js'
import {powers,NITRO,ROCKET,MINE,resolveBattle,batteryAt,batteryLane} from './battle.js'
import {BattleHud,powerDock} from './battle-hud.js'

const neutral=()=>({gas:0,brake:0,steer:0,assist:true,handbrake:false,reset:false})
const pace=['','1','2','3','4','5','6']
const fmtSpeed=x=>Math.round(Math.abs(x)*3.6)
const get=id=>document.getElementById(id)
const put=(node,text)=>{if(node.textContent!==String(text))node.textContent=text}
const PI=Math.PI
const recordInterval=.1
const touchButton=(action,contents,label)=>`<button data-hold="${action}" aria-label="${label}">${contents}</button>`

// Some browsers restrict gamepads on a local-network HTTP page.
export function readPad(){
  try{
    const pads=navigator.getGamepads?.()
    if(pads)for(const pad of pads)if(pad&&pad.connected!==false)return pad
  }catch{}
  return null
}

export class Controls {
  constructor(command){
    this.keys=new Set();this.holds=new Map();this.command=command
    this.action=neutral()
    this.buttons=[]
    this.reset=this.wipe=false
    this.powers=0
  }
  clear(){
    this.keys.clear()
    this.holds.forEach(b=>b.classList.remove('held'));this.holds.clear()
    this.reset=this.wipe=false
    this.powers=0
  }
  down(e){
    const button=e.target.closest('[data-hold]')
    if(!button)return
    e.preventDefault()
    button.setPointerCapture(e.pointerId)
    this.holds.set(e.pointerId,button)
    button.classList.add('held')
  }
  up(e){
    this.holds.get(e.pointerId)?.classList.remove('held')
    this.holds.delete(e.pointerId)
  }
  pressed(key,alt,touch){
    if(this.keys.has(key)||this.keys.has(alt))return 1
    for(const v of this.holds.values())if(v.dataset.hold===touch)return 1
    return 0
  }
  read(assist){
    const v=this.action
    v.gas=this.pressed('KeyW','ArrowUp','gas')
    v.brake=this.pressed('KeyS','ArrowDown','brake')
    v.steer=this.pressed('KeyD','ArrowRight','right')-this.pressed('KeyA','ArrowLeft','left')
    v.handbrake=!!this.pressed('Space','ShiftLeft','slide')
    v.wipe=this.wipe;v.reset=this.reset; v.assist=assist
    this.lookBack=this.keys.has('KeyB')
    const pad=readPad()
    if(pad){
      const axis=pad.axes[0]||0
      if(Math.abs(axis)>.1)v.steer=Math.sign(axis)*(Math.abs(axis)-.1)/.9
      v.gas=Math.max(v.gas,pad.buttons[7]?.value||0)
      v.brake=Math.max(v.brake,pad.buttons[6]?.value||0)
      v.handbrake||=!!pad.buttons[0]?.pressed
      this.lookBack||=!!pad.buttons[3]?.pressed
      for(const power of powers){
        const pressed=!!pad.buttons[power.button]?.pressed
        if(pressed&&!this.buttons[power.button])this.powers|=power.id
        this.buttons[power.button]=pressed
      }
      for(const i of [1,2,9]){
        if(pad.buttons[i]?.pressed&&!this.buttons[i]){
          if(i===1)this.reset=v.reset=true
          if(i===2)this.command('camera')
          if(i===9)this.command('pause')
        }
        this.buttons[i]=pad.buttons[i]?.pressed
      }
    }
    v.powers=this.powers
    return v
  }
}

// Pure pursuit aims at a moving point ahead. Sample upcoming curvature to
// compute a braking envelope rather than artificially snapping the AI to the route.
function steerRival(t,r,player){
  const s=r.state,v=Math.abs(s.speed),spec=cars[s.car],cmd=r.command
  const look=Math.min(32,8+v*.65)
  const target=t.point(s.dist+look,Math.sin(s.dist*.024)*.76+(r.lane||0),0,r.sample)
  const delta=Math.atan2(target.x-s.x,s.z-target.z)-s.heading
  cmd.steer=clamp(Math.atan(spec.wheelbase*2*Math.sin(delta)/look)*1.45/(.515/(1+v*v*.0085)+.047),-1,1)
  let limit=r.pro?40:29
  if(t.battle){
    // Ease off on long straights when the player is falling out of rocket range.
    const gap=s.dist-player.dist
    limit-=clamp((gap-55)*.25,0,limit-14)
  }
  const g=9.81*t.cfg.mu*spec.grip
  for(let d=0;d<=110;d+=5){
    const k=Math.max(1/250,Math.abs(t.at(s.dist+d,r.sample).k))
    limit=Math.min(limit,Math.sqrt(g*(r.pro?.862:.65)/k+Math.max(0,d-13)*1.35*g))
  }
  cmd.gas=clamp((limit-v)*.54,0,r.pro?1:.83)
  cmd.brake=clamp((v-limit)*.28,0,.75)
  if(t.battle){
    if(s.time>=r.nextShot && s.loot && (s.loot!==MINE || v>14)){
      cmd.powers|=ROCKET
      r.nextShot=s.time+2+s.slot
    }
    if(!s.nitroWait && limit-v>11 && s.time>2 && !s.wreck)cmd.powers|=NITRO
  }
}
function soloRivals(t,p){
  if(t.battle){
    return ['Nova','Jett'].map((name,i)=>{
      const car=(p.car+(i?5:2))%(cars.length-1)
      const state=spawn(t,car,i+2)
      return {id:i+2,name,car,paint:0,state,command:neutral(),sample:{},
        lane:i?-.96:.96,pro:i===1,nextShot:i?7:4}
    })
  }
  const rival={id:0,sample:{},car:p.car===1?0:1,paint:0,command:neutral()}
  if(p.solo==='off')return []
  if(p.solo==='best'){
    const best=p.best[t.cfg.id]
    if(!best?.ghost?.length)return []
    Object.assign(rival,{name:'Best ghost',ghost:true,car:best.ghostCar??best.car,paint:best.ghostPaint??best.paint,record:best.ghost})
  }else{
    rival.pro=p.solo==='pro'
    rival.name=rival.pro?'Pro driver':'Club driver'
    if(rival.pro)rival.car=p.car===3?0:3
  }
  rival.state=spawn(t,rival.car,rival.ghost?0:2)
  return [rival]
}
function ghostAt(t,r,elapsed){
  const s=r.state, ghost=r.record, q=elapsed/recordInterval,i=q|0
  if(i+1>=ghost.length){s.finished=1;return}
  const a=ghost[i],b=ghost[i+1],f=q-i
  s.dist=(a[0]+(b[0]-a[0])*f)/100
  s.offset=(a[1]+(b[1]-a[1])*f)/100
  s.heading=(a[2]+(b[2]-a[2])*f)/1000
  s.speed=(b[0]-a[0])/(recordInterval*100)
  s.brake=a[3]
  const road=t.point(s.dist,s.offset,0,r.sample)
  s.x=road.x;s.y=road.y;s.z=road.z;s.pitch=a.length>5?a[5]/1000:road.g;s.roll=road.bank
  s.jumpHeight=((a[4]||0)+((b[4]||0)-(a[4]||0))*f)/100
}
const hud=(r,touch)=>`<div class="hud ${r.gunner?'gunner':''} ${touch?'touch':''} ${r.battle?'combat':''}">
  <div class="timing"><small>${r.track.cfg.name}</small>
   <div class="timer"><span id="time">0:00.00</span><small id="penalty"></small></div>
   <div class="pb">${icon('clock')} ${r.party||r.battle?'Position':'Best'} <b id="personal">${r.party||r.battle?'':timeText(r.p.best[r.track.cfg.id]?.time)}</b></div>
   ${r.battle?`<div class="armor" id="armor" aria-label="Armor">${icon('shield')}<i></i><i></i><span id="takedowns"></span></div>`:''}
   <div id="fps"></div>
  </div>
  <div class="line"><i id="progress"></i><b></b><b></b></div>
  <div id="note"><div class="noteBox"><svg id="turn" viewBox="0 0 56 54"><path id="arc" fill="none" stroke="currentColor" stroke-width="7" stroke-linejoin="round"/><path d="m30 4 15 14-15 14" stroke="currentColor" stroke-width="7" fill="none"/></svg><b id="grade"></b></div><span id="metres"></span></div>
  <div class="tools"><button id="wiper" class="square" data-do="wipe" title="Wipe windshield (V)" aria-label="Wipe windshield (V)">${icon('wipe')}<b>V</b></button>${square('recover','restart','Recover (+2 s)')}${square('camera','cam','Change camera')}${square('pause','pause',r.party?'Race menu':'Pause')}</div>
  <div id="count"></div><div id="flash"></div><div id="tagArea">${r.rivals.map(m=>`<b id="tag${m.id}">${esc(m.name)}</b>`).join('')}</div>
  ${r.gunner?'<div class="sight"></div><div id="aimTip"></div>':''}
  ${powerDock(!!readPad(),r)}
  <canvas id="map" width="300" height="380"></canvas>
  <div class="distance">${icon('flag')}<b id="left"></b></div>
  <div class="dial">
    <svg viewBox="0 0 180 180">
      <path id="rim" pathLength="100" d="M30 142A79 79 0 1 1 150 142"/>
      <path id="redline" pathLength="100" d="M30 142A79 79 0 1 1 150 142"/>
      <path id="rpm" pathLength="100" d="M30 142A79 79 0 1 1 150 142"/>
    </svg>
    <span id="gear">1</span><strong id="speed">0</strong><span class="unit">KM/H</span>
  </div>
  <div class="hint" id="hint">${touch?'Hold ↑ to accelerate':readPad()?'<kbd>RT</kbd> Gas &nbsp; <kbd>LT</kbd> Brake &nbsp; <kbd>A</kbd> Handbrake &nbsp; <kbd>B</kbd> Recover &nbsp; <kbd>X</kbd> Camera':'<kbd>W A S D</kbd> Drive &nbsp; <kbd>Space</kbd> Handbrake &nbsp; <kbd>R</kbd> Recover &nbsp; <kbd>Esc</kbd> Menu'}</div>
  <div class="touchLeft">${touchButton('left',icon('back'),'Steer left')}${touchButton('right',icon('chev'),'Steer right')}</div>
  <div class="touchRight">${touchButton('slide','Drift','Handbrake')}${touchButton('brake',icon('down'),'Brake or reverse')}${touchButton('gas',icon('up'),'Accelerate')}</div>
</div>
<div id="replay" hidden>
  <div class="film"><b>● &nbsp; REC</b><strong id="filmLabel"></strong></div>
  <div class="crashCard"><small>CRASH REPORT</small><strong id="joke"></strong>
    <b id="crashSpeed"></b><span id="respawn"></span></div>
  <button data-do="recover">Skip <kbd>Enter</kbd></button>
</div>`
export class Race {
  constructor(p,audio,party=null,battle=false){
    this.p=p;this.audio=audio;this.party=party
    this.track=party?.track||makeTrack(p.stage,battle)
    this.battle=this.track.battle
    this.a=party?.state||spawn(this.track,p.car,battle?1:0,true,p.builds?.[p.car])
    if(!party)this.a.boostType=p.boost||NITRO
    this.rivals=party?.rivals||soloRivals(this.track,p)
    if(this.battle&&!party)this.field=[this.a,...this.rivals.map(r=>r.state)]
    this.gunner=!!party?.me.driver
    this.aim={yaw:0,pitch:-.05}
    this.paint=party?.driver?.paint??party?.me.paint??p.paints[p.car]
    this.peak=0;this.record=[];this.splits=[];this.point={}
    this.ticks=0;this.elapsed=-3;this.remainder=0;this.lastCount=4
    this.noteIndex=0;this.call=-1;this.spoken=-1;this.lastSpeech=-10;this.notice=0;this.hits=0;this.penalty=0
    this.frames=0;this.total=0;this.lastHud=-1;this.anchor={}
    this.replay=new CrashReplay()
    this.idle=neutral()
    this.paused=false;this.done=false
  }
  get place(){
    if(this.party)return 1+this.party.standings.indexOf(this.party.driver)
    let place=1
    for(const {state:s} of this.rivals){
      if(s.finished?s.time+s.penalty<this.a.time+this.a.penalty:s.dist>this.a.dist)place++
    }
    return place
  }
  prepare(g){
    this.g=g
    this.world=g.stage(this.track,this.a,this.paint,this.rivals)
    this.world.gunnerAim=this.gunner?this.aim:null
    this.draw(0,false)
  }
  start(ui){
    const touch=this.p.touch||navigator.maxTouchPoints>0
    ui.innerHTML=hud(this,touch)
    const els=this.el={}
    for(const el of ui.querySelectorAll('[id]'))els[el.id]=el
    this.map=els.map.getContext('2d')
    this.powerHud=new BattleHud(this)
    this.audio.driving(true,this.a.car,this.track.cfg.id)
    this.hud(0)
  }
  run(dt,ctrl){
    if(this.done||(!this.party&&this.paused))return
    const requested=this.paused?this.idle:ctrl.read(this.p.assist)
    if(this.paused&&!this.party)return
    // Release the foot brake near rest. Holding it engages reverse.
    if(this.paused){
      this.idle.brake=this.a.speed>4?1:0
      this.idle.handbrake=!this.idle.brake
    }
    const input=this.paused?this.idle:requested
    if(this.gunner){
      if(!this.paused&&!this.a.crashLeft){
        const angle=this.aim.yaw+input.steer*dt*1.85
        this.aim.yaw=Math.atan2(Math.sin(angle),Math.cos(angle))
        this.aim.pitch=clamp(this.aim.pitch+(input.gas-input.brake)*dt*.7,-1.1,.75)
        this.party.aim(this.aim.yaw,this.aim.pitch,!!(input.powers&2))
      }
      input.powers=0
    }else if(this.party?.me.gunner)input.powers&=1
    if(input.powers&&!this.a.crashLeft)this.powerHud?.request(input.powers)
    if(this.party){
      this.elapsed=this.party.elapsed
      this.a=this.party.frame(input)
      this.rivals=this.party.rivals
      ctrl.reset=ctrl.wipe=false; ctrl.powers=0
    }else{
      const prev=this.elapsed
      this.elapsed+=dt
      this.remainder+=Math.max(0,this.elapsed)-Math.max(0,prev)
      while(this.remainder>=DT && !this.a.finished){
        const a=this.a
        if(!this.battle && this.ticks%10===0 && this.ticks<60000)this.record.push([Math.round(a.dist*100),Math.round(a.offset*100),Math.round(a.heading*1000),a.brake>.4?1:0,Math.round(a.jumpHeight*100),Math.round(a.pitch*1000)])
        step(this.track,a,input)
        ctrl.reset=ctrl.wipe=input.wipe=input.reset=false
        ctrl.powers=0;input.powers=0
        for(const rival of this.rivals){
          if(rival.ghost || rival.state.finished)continue
          if(this.ticks%4===0)steerRival(this.track,rival,a)
          step(this.track,rival.state,rival.command)
          rival.command.powers=0
        }
        if(this.battle){resolveCollisions(this.track,this.field);resolveBattle(this.field)}
        this.ticks++;this.remainder-=DT
      }
      if(this.rivals[0]?.ghost)ghostAt(this.track,this.rivals[0],this.a.time)
    }
    const a=this.a
    this.peak=Math.max(this.peak,a.speed)
    if(this.paused)return
    const clip=this.replay
    if(a.crashLeft && !clip.active){
      clip.start(this.track,a,this.rivals)
      this.crashed=true
      this.audio.stopCall()
      put(this.el.joke,clip.joke)
      put(this.el.crashSpeed,Math.round(a.impactSpeed)+' KM/H AT IMPACT')
      put(this.el.respawn,'Returning to '+clip.destination)
    }else if(!a.crashLeft && clip.active){
      clip.clear()
      this.el.replay.hidden=true
      this.el.speed.closest('.hud').hidden=false
      this.world.camHeading=a.heading
      this.world.camGrade=a.pitch
      this.world.gaze=0
      this.spoken=-1
      this.call=-1
      this.flash('Back on track · '+clip.destination)
    }
    if(a.hits>this.hits){
      this.audio.cue('impact')
      this.hits=a.hits
      if(a.impactSpeed>=140){
        this.impact?.cancel()
        this.impact=this.g.canvas.animate([{filter:'grayscale(1) contrast(1.65)'},{filter:'grayscale(1) contrast(1)'}],500)
      }
    }
    if(clip.active){
      if(a.time-clip.end<1.5)clip.capture(a,this.rivals)
      clip.sample(a.crashLeft)
      const film=clip.phase==='film'
      this.el.replay.hidden=clip.phase==='impact'
      this.el.speed.closest('.hud').hidden=!this.el.replay.hidden
      this.el.replay.dataset.phase=clip.phase
      put(this.el.filmLabel,clip.slow?'SLOW MOTION':'CRASH REPLAY')
      if(clip.hit&&!clip.sounded){clip.sounded=true;this.audio.cue('impact')}
      this.audio.update(dt,film?clip.car:a)
      if(clip.phase!=='message')this.draw(dt)
      return
    }
    if(a.penalty>this.penalty)clip.clear()
    clip.capture(a,this.rivals)
    if(a.penalty>this.penalty){this.flash('Recovery  +2 s');this.penalty=a.penalty;this.world.camHeading=a.heading}
    if(this.splits.length<2&&a.dist>=this.track.splits[this.splits.length]){
      this.splits.push(a.time+a.penalty)
      this.flash('Split '+this.splits.length+'   '+timeText(a.time+a.penalty))
      this.audio.cue('split')
    }
    this.audio.update(dt,a)
    this.draw(dt,ctrl.lookBack)
    this.hud(dt)
    this.g.profile(dt)
  }
  draw(dt,back=false){
    if(this.replay.active && this.replay.phase==='film'){
      const r=this.replay
      this.world.draw(r.car,dt*(r.slow?.435:1),0,r.rivals,false,r)
      return
    }
    if(this.gunner)return this.world.draw(this.a,dt,2,this.rivals,false)
    this.world.draw(this.a,dt,this.p.view,this.rivals,back)
    if(this.el)this.el.speed.closest('.hud').classList.toggle('inside',this.p.view===3&&!back&&!this.a.wreck)
    if(this.el)this.el.speed.closest('.dial').hidden=this.p.view===3&&!back&&!this.a.wreck
  }
  flash(message){
    if(!this.el)return
    put(this.el.flash,message);this.notice=2.1
  }
  hud(dt){
    const e=this.el,a=this.a,track=this.track
    const count=Math.ceil(-this.elapsed)
    if(count!==this.lastCount){
      if(count>=0&&count<=3)this.audio.cue(count===0?'go':'tick')
      this.lastCount=count
      put(e.count,count>0?count:count===0?'Go!':'')
      e.count.classList.toggle('go',count===0)
    }
    e.hint.hidden=this.elapsed>3.25 || a.speed>3
    if(this.notice>0){this.notice-=dt;if(this.notice<=0)put(e.flash,'')}
    this.frames++;this.total+=dt
    if(this.total>=.65){
      put(e.fps,this.p.fps?Math.round(this.frames/this.total)+' FPS · '+['Low','Balanced','High'][this.g.level]:'')
      this.frames=0;this.total=0
    }
    if(this.lastHud>0 && this.elapsed-this.lastHud<.025)return
    this.lastHud=this.elapsed
    put(e.time,timeText(a.time+a.penalty))
    put(e.penalty,a.penalty?'+'+a.penalty+' s':'')
    put(e.speed,fmtSpeed(a.speed))
    put(e.gear,a.gear<0?'R':a.gear)
    put(e.left,km(Math.max(0,track.length-a.dist)))
    e.rpm.style.strokeDasharray=(100*a.rpm/7800).toFixed(1)+' 100'
    e.progress.style.transform='scaleX('+clamp(a.dist/track.length,0,1)+')'
    if(this.party||this.battle)put(e.personal,this.place+' / '+(this.party?.standings.length??this.field.length))
    e.wiper.classList.toggle('dirty',!!a.mud)
    e.wiper.hidden=this.p.view!==3
    this.powerHud?.update()
    while(this.noteIndex>0&&a.dist<track.notes[this.noteIndex-1].end-18)this.noteIndex--
    while(this.noteIndex<track.notes.length&&a.dist>track.notes[this.noteIndex].end-16)this.noteIndex++
    if(this.elapsed-this.lastSpeech>=1.28){
      const index=nextCall(track,a,this.spoken)
      if(index>=0){
        this.spoken=index
        this.lastSpeech=this.elapsed
        if(this.p.voice&&!this.p.muted&&this.p.volume)this.audio.call(track.notes[index])
      }
    }
    const note=track.notes[this.noteIndex]
    e.note.hidden=this.elapsed<.5 || !note || note.at-a.dist>clamp(a.speed*2.6,22,145)&&this.spoken<this.noteIndex&&this.call!==this.noteIndex
    if(note&&!e.note.hidden){
      const distance=Math.max(0,note.at-a.dist)
      if(this.call!==this.noteIndex){
        this.call=this.noteIndex
        e.turn.style.transform=note.dir===1?'none':'scaleX(-1)'
        const clr=note.grade<3?'#ff7853':note.grade<5?'#ffca24':'#9ee471'
        e.note.style.setProperty('--note',clr)
        e.arc.setAttribute('d',note.grade<=2?'M9 50 V18 H43':note.grade<5?'M9 50 Q9 18 36 18 H43':'M8 50 Q20 18 43 18')
        put(e.grade,pace[note.grade])

      }
      // Warn early enough to slow down, allowing for driver reaction time.
      const braking=(a.speed*a.speed-(note.target/3.6)**2)/(14*track.cfg.mu)+a.speed*.48
      const overspeed=a.speed*3.6>note.target+6&&distance<braking
      e.metres.classList.toggle('braking',overspeed)
      put(e.metres,overspeed?'Brake · '+note.target+' km/h':distance<5?note.target+' km/h':Math.round(distance/5)*5+' m')
    }
    for(const el of e.tagArea.children)el.hidden=true
    for(const rival of this.rivals){
      const tag=e['tag'+rival.id]
      if(tag&&!rival.state.finished&&this.world.project(rival,this.point)){
        if(this.battle){
          const status=rival.state.shield?'Shield':rival.state.armor+' HP'
          put(tag,rival.name+' · '+status)
        }
        tag.style.left=this.point.x+'px';tag.style.top=this.point.y+'px'
        tag.hidden=false
      }
    }
    this.drawMap()
  }
  drawMap(){
    const ctx=this.map,track=this.track,a=this.a
    ctx.clearRect(0,0,300,380)
    const pos=(x,z)=>{
      const dx=x-a.x,dz=z-a.z
      this.point.x=150+(dx*Math.cos(a.heading)+dz*Math.sin(a.heading))*1.64
      this.point.y=306+(-dx*Math.sin(a.heading)+dz*Math.cos(a.heading))*1.64
    }
    ctx.beginPath();ctx.lineCap='round';ctx.lineJoin='round'
    for(let i=-36;i<=214;i+=3){
      const d=a.dist+i
      if(d<0||d>track.length)continue
      const road=track.at(d,this.anchor)
      pos(road.x,road.z)
      ctx.lineTo(this.point.x,this.point.y)
    }
    ctx.lineWidth=18;ctx.strokeStyle='#0b111ccc';ctx.stroke()
    ctx.lineWidth=10;ctx.strokeStyle='#f1f5f8';ctx.stroke()
    if(this.battle){
      const d=batteryAt(a.nextBattery)
      if(d<track.length-20 && d-a.dist<170){
        const p=track.point(d,batteryLane(a.nextBattery),0,this.anchor)
        pos(p.x,p.z)
        ctx.beginPath();ctx.arc(this.point.x,this.point.y,9,0,PI*2)
        ctx.fillStyle='#ffca24';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#241905';ctx.stroke()
      }
    }
    for(const rival of this.rivals){
      const s=rival.state
      pos(s.x,s.z)
      ctx.beginPath();ctx.arc(this.point.x,this.point.y,8,0,PI*2)
      ctx.fillStyle='#ff5959';ctx.fill()
    }
    ctx.fillStyle='#ffca24';ctx.lineWidth=4;ctx.strokeStyle='#0b111c'
    ctx.beginPath();ctx.moveTo(150,286);ctx.lineTo(165,322);ctx.lineTo(150,315);ctx.lineTo(135,322);ctx.closePath();ctx.fill();ctx.stroke()
  }
  dispose(){
    this.impact?.cancel();this.world?.dispose();this.stopSounds()
  }
  stopSounds(){
    this.audio.driving(false)
    this.audio.stopCall()
  }
}
