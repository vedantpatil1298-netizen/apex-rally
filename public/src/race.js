import {makeTrack,step,spawn,DT} from './physics.js'
import {cars,clamp,timeText,km} from './data.js'
import {icon,square,esc} from './ui.js'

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
    this.reset=false
  }
  clear(){
    this.keys.clear()
    this.holds.forEach(b=>b.classList.remove('held'));this.holds.clear()
    this.reset=false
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
    v.reset=this.reset; v.assist=assist
    this.lookBack=this.keys.has('KeyB')
    const pad=readPad()
    if(pad){
      const axis=pad.axes[0]||0
      if(Math.abs(axis)>.1)v.steer=Math.sign(axis)*(Math.abs(axis)-.1)/.9
      v.gas=Math.max(v.gas,pad.buttons[7]?.value||0)
      v.brake=Math.max(v.brake,pad.buttons[6]?.value||0)
      v.handbrake||=!!pad.buttons[0]?.pressed
      this.lookBack||=!!pad.buttons[3]?.pressed
      for(const i of [1,2,9]){
        if(pad.buttons[i]?.pressed&&!this.buttons[i]){
          if(i===1)this.reset=v.reset=true
          if(i===2)this.command('camera')
          if(i===9)this.command('pause')
        }
        this.buttons[i]=pad.buttons[i]?.pressed
      }
    }
    return v
  }
}

// Pure pursuit aims at a moving point ahead. Sample upcoming curvature to
// compute a braking envelope rather than artificially snapping the AI to the route.
function steerRival(t,r){
  const s=r.state,v=Math.abs(s.speed),spec=cars[s.car],cmd=r.command
  const look=Math.min(32,8+v*.65)
  const target=t.point(s.dist+look,Math.sin(s.dist*.024)*.76,0,r.sample)
  const delta=Math.atan2(target.x-s.x,s.z-target.z)-s.heading
  cmd.steer=clamp(Math.atan(spec.wheelbase*2*Math.sin(delta)/look)*1.45/(.515/(1+v*v*.0085)+.047),-1,1)
  let limit=r.pro?40:29
  const g=9.81*t.cfg.mu*spec.grip
  for(let d=0;d<=110;d+=5){
    const k=Math.max(1/250,Math.abs(t.at(s.dist+d,r.sample).k))
    limit=Math.min(limit,Math.sqrt(g*(r.pro?.862:.65)/k+Math.max(0,d-13)*1.35*g))
  }
  cmd.gas=clamp((limit-v)*.54,0,r.pro?1:.83)
  cmd.brake=clamp((v-limit)*.28,0,.75)
}
function soloRivals(t,p){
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
  s.x=road.x;s.y=road.y;s.z=road.z;s.pitch=road.g;s.roll=road.bank
}
function spoken(note,p){
  if(!p.voice||p.muted||p.volume===0||!window.speechSynthesis)return
  const voice=speechSynthesis.getVoices().find(v=>v.localService&&v.lang.startsWith('en'))
  if(!voice)return
  const say=new SpeechSynthesisUtterance((note.dir>0?'Right ':'Left ')+note.grade)
  say.voice=voice;say.rate=1.04;say.volume=p.volume
  speechSynthesis.cancel();speechSynthesis.speak(say)
}
const hud=(r,touch)=>`<div class="hud ${touch?'touch':''}">
  <div class="timing"><small>${r.track.cfg.name}</small>
   <div class="timer"><span id="time">0:00.00</span><small id="penalty"></small></div>
   <div class="pb">${icon('clock')} ${r.party?'Position':'Best'} <b id="personal">${r.party?'':timeText(r.p.best[r.track.cfg.id]?.time)}</b></div>
   <div id="fps"></div>
  </div>
  <div class="line"><i id="progress"></i><b></b><b></b></div>
  <div id="note"><div class="noteBox"><svg id="turn" viewBox="0 0 56 54"><path id="arc" fill="none" stroke="currentColor" stroke-width="7" stroke-linejoin="round"/><path d="m30 4 15 14-15 14" stroke="currentColor" stroke-width="7" fill="none"/></svg><b id="grade"></b></div><span id="metres"></span></div>
  <div class="tools">${square('recover','restart','Recover (+2 s)')}${square('camera','cam','Change camera')}${square('pause','pause',r.party?'Race menu':'Pause')}</div>
  <div id="count"></div><div id="flash"></div><div id="tagArea">${r.rivals.map(m=>`<b id="tag${m.id}">${esc(m.name)}</b>`).join('')}</div>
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
</div>`
export class Race {
  constructor(p,audio,party=null){
    this.p=p;this.audio=audio;this.party=party
    this.track=party?.track||makeTrack(p.stage)
    this.a=party?.state||spawn(this.track,p.car)
    this.rivals=party?.rivals||soloRivals(this.track,p)
    this.paint=party?.me.paint??p.paints[p.car]
    this.peak=0;this.record=[];this.splits=[];this.point={}
    this.ticks=0;this.elapsed=-3;this.remainder=0;this.lastCount=4
    this.noteIndex=0;this.call=-1;this.notice=0;this.hits=0;this.penalty=0
    this.frames=0;this.total=0;this.lastHud=-1;this.anchor={}
    this.idle=neutral()
    this.paused=false;this.done=false
  }
  prepare(g){
    this.g=g
    this.world=g.stage(this.track,this.a,this.paint,this.rivals)
    this.draw(0,false)
  }
  start(ui){
    const touch=this.p.touch||navigator.maxTouchPoints>0
    ui.innerHTML=hud(this,touch)
    const els=this.el={}
    for(const el of ui.querySelectorAll('[id]'))els[el.id]=el
    this.map=els.map.getContext('2d')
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
    if(this.party){
      this.elapsed=this.party.elapsed
      this.a=this.party.frame(input)
      this.rivals=this.party.rivals
      ctrl.reset=false
    }else{
      const prev=this.elapsed
      this.elapsed+=dt
      this.remainder+=Math.max(0,this.elapsed)-Math.max(0,prev)
      const rival=this.rivals[0]
      while(this.remainder>=DT && !this.a.finished){
        const a=this.a
        if(this.ticks%10===0 && this.ticks<60000)this.record.push([Math.round(a.dist*100),Math.round(a.offset*100),Math.round(a.heading*1000),a.brake>.4?1:0])
        step(this.track,a,input)
        ctrl.reset=false;input.reset=false
        if(rival&&!rival.ghost&&!rival.state.finished){
          if(this.ticks%4===0)steerRival(this.track,rival)
          step(this.track,rival.state,rival.command)
        }
        this.ticks++;this.remainder-=DT
      }
      if(rival?.ghost)ghostAt(this.track,rival,this.a.time)
    }
    const a=this.a
    this.peak=Math.max(this.peak,a.speed)
    if(this.paused)return
    if(a.hits>this.hits){this.audio.cue('impact');this.hits=a.hits}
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
  draw(dt,back=false){this.world.draw(this.a,dt,this.p.view,this.rivals,back)}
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
    if(this.party)put(e.personal,(1+this.party.standings.indexOf(this.party.me))+' / '+this.party.room.players.length)
    while(this.noteIndex>0&&a.dist<track.notes[this.noteIndex-1].end-18)this.noteIndex--
    while(this.noteIndex<track.notes.length&&a.dist>track.notes[this.noteIndex].end-16)this.noteIndex++
    const note=track.notes[this.noteIndex]
    e.note.hidden=this.elapsed<.5 || !note || note.at-a.dist>145
    if(note&&!e.note.hidden){
      const distance=Math.max(0,note.at-a.dist)
      if(this.call!==this.noteIndex){
        this.call=this.noteIndex
        e.turn.style.transform=note.dir===1?'none':'scaleX(-1)'
        const clr=note.grade<3?'#ff7853':note.grade<5?'#ffca24':'#9ee471'
        e.note.style.setProperty('--note',clr)
        e.arc.setAttribute('d',note.grade<=2?'M9 50 V18 H43':note.grade<5?'M9 50 Q9 18 36 18 H43':'M8 50 Q20 18 43 18')
        put(e.grade,pace[note.grade])
        spoken(note,this.p)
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
    this.world?.dispose();this.stopSounds()
  }
  stopSounds(){
    this.audio.driving(false)
    if(this.p.voice)window.speechSynthesis?.cancel()
  }
}

