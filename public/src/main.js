import * as UI from './ui.js'
import {cars,stages,paints,clamp} from './data.js'
import {RallyAudio} from './audio.js'
import {Party} from './party.js'
import {Race,Controls,readPad} from './race.js'
import qrCode from '../vendor/qr.js'

const $=id=>document.getElementById(id)
const ui=$('ui'),overlay=$('overlay'),canvas=$('game')
const {btn,modal,icon,esc}=UI
const storageKey='apex-rally-v1'
const data={name:'Driver',xp:0,credits:1500,car:0,paints:[0,0,0,0],unlocked:[0],stage:0,
  best:[null,null,null,null],runs:0,speed:0,wins:0,gold:0,view:0,volume:.54,muted:false,
  quality:'auto',fps:false,touch:false,assist:true,voice:false,solo:'best'}
try{
  const saved=JSON.parse(localStorage.getItem(storageKey))
  if(saved&&cars[saved.car]&&stages[saved.stage]&&Array.isArray(saved.best))Object.assign(data,saved)
}catch{}
const audio=new RallyAudio(),ctrl=new Controls(handle)
audio.setVolume(data.muted?0:data.volume)
const party=new Party({onRoom,onError:notify,onClose(message){home();notify(message)}})
let screen='',dialog='',gfx=null,bay=null,race=null,choice=0,from='home',selected=0
let token=0,round=0,toastTimer,previous=0,drag=null,stats=null,qr='',lastURL=''
let cardPhotos=[],padActions=[],requestPending=false
const paint=()=>data.paints[data.car]
const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
const toggle=(n,d,len)=>(n+d+len)%len
const cleanName=s=>Array.from(s.normalize('NFKC').replace(/[^\p{L}\p{M}\p{N} ._-]/gu,'').trim().replace(/ +/g,' ')).slice(0,16).join('')||'Driver'
function save(){
  try{localStorage.setItem(storageKey,JSON.stringify(data))}
  catch{notify('This browser could not save your progress.')}
}
function notify(text){
  clearTimeout(toastTimer)
  $('toast').textContent=text
  $('toast').classList.add('active')
  toastTimer=setTimeout(()=>$('toast').classList.remove('active'),3100)
}
function showDialog(id='',content=''){
  dialog=id;overlay.innerHTML=content;ui.inert=!!id
  if(id)ctrl.clear()
}
function clearView(){
  token++
  if(race){race.dispose();race=null}
  if(bay){bay.dispose();bay=null}
  canvas.hidden=true;showDialog();ctrl.clear()
  stats=null;drag=null
}
function page(name,html){
  screen=name;ui.innerHTML=html;ui.scrollTop=0
}
function home(){
  clearView()
  if(party.room)party.leave()
  round=0;selected=0;from='home'
  page('home',UI.home(data))
}
function mark(i,sound=true){
  if(i!==selected&&sound)audio.cue('move')
  selected=i
  for(const [k,b] of ui.querySelectorAll('.menuItem').entries())b.classList.toggle('chosen',k===selected)
}
function showLoading(message,network=false){
  page('loading',`<div class="loading"><div class="spinner"></div><h2>${esc(message)}</h2>
    <p id="loadingStatus"></p>${network?btn('cancelLoad','Cancel','close'):''}</div>`)
}
async function graphics(){
  if(!gfx){
    const {Graphics}=await import('./renderer.js')
    gfx??=new Graphics(canvas)
    gfx.setQuality(data.quality)
  }
  return gfx
}
function failLoad(err){
  console.error(err)
  home()
  showDialog('problem',modal('Unable to load 3D',`<p>Enable WebGL or hardware acceleration and reload this tab. Low power mode uses a smaller canvas.</p><p>${esc(err.message)}</p>${btn('low','Use low power','gear','primary')}`))
}
async function openGarage(){
  clearView()
  showLoading('My garage')
  const key=token
  try{
    await nextFrame()
    const g=await graphics()
    if(token!==key)return
    const shop=await g.workshop(data.car,paint())
    if(token!==key){shop.dispose();return}
    bay=shop;canvas.hidden=false
    page('garage',UI.garage(data));bay.draw()
  }catch(e){if(key===token)failLoad(e)}
}
function chooseCar(){
  choice=data.car
  canvas.hidden=true
  cardPhotos=cars.map((c,i)=>gfx.photo(i,data.paints[i]))
  page('cars',UI.carSelect(data,choice,cardPhotos))
}
function returnGarage(){
  canvas.hidden=false
  bay.change(data.car,paint())
  bay.draw()
  page('garage',UI.garage(data))
}
function chooseStage(){
  from=screen==='garage'?'garage':'home'
  clearView()
  choice=data.stage
  page('stages',UI.stageSelect(data,choice))
}
function back(){
  if(dialog){
    if(dialog==='pause')return resume()
    if(race?.paused)return pause()
    if(dialog==='invite' || dialog==='party')history.replaceState(null,'',location.pathname)
    showDialog();return
  }
  switch(screen){
    case 'garage':case 'records':case 'results':case 'lobby':home();break
    case 'stages':if(from==='garage')openGarage();else home();break
    case 'cars':case 'paint':returnGarage();break
    case 'race':pause();break
    case 'loading':if(party.room)party.cancel();else home();break
  }
}
function pause(){
  if(!race||race.done||screen!=='race')return
  const pad=readPad()
  for(const i of [0,1,9,12,13,14,15])padActions[i]=!!pad?.buttons[i]?.pressed
  race.paused=true;race.stopSounds()
  showDialog('pause',modal(race.party?'Race menu':'Paused',`
    ${race.party?'<p>The clock keeps running in multiplayer. Your car brakes while this menu is open.</p>':''}
    ${btn('resume','Resume','play','primary')}
    ${race.party?'':btn('retry','Restart stage','restart')}
    ${btn('controls','Controls','control')}
    ${btn('settings','Settings','gear')}
    ${race.party?btn('retire','Retire from race','flag'):btn('home','Main menu','back')}
    ${race.party?btn('leave','Leave party','close'):''}`,'resume'))
}
function resume(){
  if(!race)return
  showDialog()
  ctrl.clear();race.paused=false
  const pad=readPad()
  for(const i of [1,2,9])ctrl.buttons[i]=!!pad?.buttons[i]?.pressed
  audio.driving(true,race.a.car,race.track.cfg.id)
  previous=performance.now()
}
async function start(partyRace=false){
  clearView()
  const key=token
  const network=partyRace?party:null
  const captured=network?.room.round
  const r=race=new Race(data,audio,network)
  showLoading(r.track.cfg.name,partyRace)
  try{
    await nextFrame()
    const [g]=await Promise.all([graphics(),document.fonts.ready,import('./landscape.js').then(m=>m.loadSkies()).catch(()=>{})])
    if(key!==token)return
    r.prepare(g)
    await nextFrame()
    if(key!==token)return
    if(network){
      party.loaded(captured)
      if($('loadingStatus'))$('loadingStatus').textContent='Waiting for drivers'
    }else launch()
  }catch(err){
    if(key!==token)return
    if(network){
      party.cancel(captured)
      notify('Unable to load the course. Check WebGL settings.')
      console.error(err)
    }else failLoad(err)
  }
}
function launch(){
  if(!race||screen==='race')return
  $('toast').classList.remove('active')
  screen='race';canvas.hidden=false;previous=performance.now()
  race.start(ui)
  race.draw(0)
}
function finish(){
  const r=race
  if(!r)return
  const t=r.track.cfg,key=t.id
  if(!r.done){
    r.done=true;r.stopSounds();ctrl.clear();showDialog();r.world?.finish(r.a)
    stats={pb:false,credits:0,xp:0,medal:'Bronze',counted:false}
    if(!r.party?.me.dnf){
      const time=r.party?r.party.me.time:r.a.time+r.a.penalty
      stats.pb=!data.best[key]||time<data.best[key].time
      const gold=time<=t.gold,silver=time<=t.gold*1.2
      stats.medal=gold?'Gold':silver?'Silver':'Bronze'
      stats.xp=(gold?300:silver?225:150)+(stats.pb?50:0)
      stats.credits=(gold?550:silver?375:250)+(stats.pb?100:0)
      data.runs++;if(gold)data.gold++
      data.credits+=stats.credits;data.xp+=stats.xp;data.speed=Math.max(data.speed,r.peak)
      // A multiplayer time can be a record without replacing the fastest solo replay.
      const best=data.best[key]??={}
      const ghostTime=best.ghostTime??(best.ghost?.length?best.time:Infinity)
      if(best.ghost?.length&&best.ghostTime==null){
        best.ghostTime=best.time;best.ghostCar=best.car;best.ghostPaint=best.paint
      }
      if(!r.party&&!r.a.penalty&&time<ghostTime&&r.ticks<60000)
        Object.assign(best,{ghost:r.record,ghostTime:time,ghostCar:r.a.car,ghostPaint:r.paint})
      if(stats.pb)Object.assign(best,{time,car:r.a.car,paint:r.paint})
      audio.cue(stats.pb?'record':'finish');save()
    }
  }
  if(r.party?.room.phase==='results'&&!stats.counted){
    stats.counted=true
    if(!r.party.me.dnf&&r.party.standings[0].id===r.party.id){data.wins++;save()}
  }
  page('results',UI.results(r,data,stats))
}
function refreshResults(){
  if(!race?.party||!$('timeout'))return
  $('standings').innerHTML=UI.standings(party)
  $('timeout').textContent='Waiting for drivers · '+Math.ceil(party.remaining)+' s left'
}
function shareCode(){
  if(lastURL!==party.link){
    lastURL=party.link
    const symbol=qrCode(0,'M')
    symbol.addData(lastURL);symbol.make()
    qr=symbol.createSvgTag({cellSize:4,margin:12,scalable:true,alt:'Scan to join the party'})
  }
  return qr
}
function onRoom(room){
  switch(room.phase){
    case 'lobby':{
      const scrolled=ui.querySelector('.lobby')?.scrollTop||0
      const showQR=dialog==='qr'
      const focused=document.activeElement?.dataset?.do
      clearView()
      history.replaceState(null,'',location.pathname)
      page('lobby',UI.lobby(party,shareCode()))
      ui.querySelector('.lobby').scrollTop=scrolled
      if(showQR)inviteQR()
      else if(focused)ui.querySelector(`[data-do="${focused}"]`)?.focus({preventScroll:true})
      break
    }
    case 'loading':
      if(round!==room.round){round=room.round;start(true)}
      else if($('loadingStatus'))$('loadingStatus').textContent=room.players.filter(m=>m.loaded).length+' / '+room.players.length+' ready'
      break
    case 'race':
      if(party.me.time!=null||party.me.dnf)finish()
      else launch()
      break
    case 'results':finish()
  }
}
async function connect(action){
  if(requestPending)return
  if($('name'))data.name=cleanName($('name').value)
  const code=$('code')?.value||''
  const member={name:data.name,car:data.car,paint:paint()}
  requestPending=true;save()
  try{
    if(action==='join')await party.join(code,member)
    else await party.create(member,data.stage)
  }catch(e){
    if($('partyError'))$('partyError').textContent=e.message
    else notify(e.message)
  }finally{requestPending=false}
}
function inviteQR(){
  showDialog('qr',modal('Party '+party.room.code,`<button class="largeQr" aria-label="Close QR code" data-do="close">${shareCode()}</button>
    <p>${party.link.includes('127.0.0.1')?'This party is available on this computer only.':'Scan to join on the same Wi-Fi.'}</p>`))
}
async function shareInvite(){
  const url=party.link
  if(!url||!navigator.share)return
  try{
    await navigator.share({title:"Vedant's Rally Game",text:"Join my Vedant's Rally Game party on the same Wi-Fi.",url})
  }catch(error){
    if(error.name!=='AbortError'&&url===party.link)notify('Sharing is unavailable. Use Copy link or scan the code.')
  }
}
async function copyInvite(){
  const field=$('shareLink')
  try{await navigator.clipboard.writeText(field.value);notify('Party link copied')}
  catch{
    field.focus();field.select();field.setSelectionRange(0,field.value.length)
    try{if(document.execCommand('copy')){notify('Party link copied');return}}catch{}
    notify('Copy the selected link to share it.')
  }
}

function applySetting(input){
  const k=input.dataset.opt
  if(!k)return
  const v=input.type==='checkbox'?input.checked:input.type==='range'||k==='view'?+input.value:input.value
  data[k]=v
  if(k==='volume'){data.muted=false;audio.setVolume(v)}
  if(k==='quality'&&gfx){
    gfx.setQuality(v)
    if(race)race.draw(0)
  }
  if(k==='touch'&&race)ui.querySelector('.hud')?.classList.toggle('touch',v||navigator.maxTouchPoints>0)
  if(k==='view'&&race)race.draw(0)
  if(k==='voice'&&v){
    const voices=window.speechSynthesis?.getVoices()
    if(!voices?.some(x=>x.localService&&x.lang.startsWith('en'))){
      notify('Spoken notes need a local English voice. Visual notes stay on.')
    }
  }
  save()
}
function setMute(){
  data.muted=!(data.muted||!data.volume)
  if(!data.muted&&!data.volume)data.volume=.54
  audio.setVolume(data.muted?0:data.volume)
  if(data.muted&&data.voice)window.speechSynthesis?.cancel()
  const b=ui.querySelector('[data-do=mute]')
  if(b){b.innerHTML=icon(data.muted?'mute':'audio');b.title=data.muted?'Unmute':'Mute';b.setAttribute('aria-label',b.title)}
  else notify(data.muted?'Sound off':'Sound on')
  save()
}
async function fullscreen(){
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen()
    else if(document.documentElement.webkitRequestFullscreen)document.documentElement.webkitRequestFullscreen()
    else notify('Fullscreen is unavailable in this browser.')
  }catch{notify('Fullscreen is unavailable in this browser.')}
}
function handle(action){
  let [id,raw]=action.split(':');const arg=Number(raw)
  if(id==='close'||id==='back'){audio.cue('back');back();return}
  if(id!=='mute')audio.cue('select')
  switch(id){
    case 'home':case 'leave':home();break
    case 'play':case 'retry':start();break
    case 'nextStage':data.stage=toggle(data.stage,1,stages.length);save();start();break
    case 'full':fullscreen();break
    case 'mute':setMute();break
    case 'garage':openGarage();break
    case 'controls':showDialog('controls',modal('Controls',UI.controls()));break
    case 'settings':
      window.speechSynthesis?.getVoices()
      showDialog('settings',UI.settings(data,!!race));break
    case 'low':data.quality='low';gfx?.setQuality('low');save();showDialog();break
    case 'profile':showDialog('profile',UI.profile(data));break
    case 'saveName':data.name=cleanName($('name').value);save();home();break
    case 'records':page('records',UI.records(data));break
    case 'record':data.stage=arg;save();start();break
    case 'stages':chooseStage();break
    case 'course':choice=arg;page('stages',UI.stageSelect(data,choice));break
    case 'playStage':case 'selectStage':
      data.stage=choice;save()
      if(id==='playStage')start();else back();break
    case 'cars':chooseCar();break
    case 'model':choice=arg;page('cars',UI.carSelect(data,choice,cardPhotos));break
    case 'selectCar':data.car=choice;save();returnGarage();break
    case 'paint':choice=paint();page('paint',UI.customize(data,choice));break
    case 'color':
      choice=arg;bay.change(data.car,choice);bay.draw();page('paint',UI.customize(data,choice));break
    case 'applyPaint':
      if(!data.unlocked.includes(choice)){
        if(data.credits<paints[choice].cost)return
        data.credits-=paints[choice].cost;data.unlocked.push(choice)
      }
      data.paints[data.car]=choice;save();returnGarage();notify(paints[choice].name+' paint applied');break
    case 'party':showDialog('party',UI.partyForm(data));break
    case 'invite':case 'create':case 'join':connect(id);break
    case 'copy':copyInvite();break
    case 'share':shareInvite();break
    case 'qr':inviteQR();break
    case 'car':{
      const car=toggle(party.me.car,arg,cars.length)
      party.update({car,paint:data.paints[car]});break
    }
    case 'stage':party.stage(toggle(party.room.stage,arg,stages.length));break
    case 'ready':party.ready();break
    case 'startParty':party.start();break
    case 'cancelLoad':party.cancel();break
    case 'rematch':party.rematch();break
    case 'retire':party.retire();break
    case 'pause':pause();break
    case 'resume':resume();break
    case 'recover':ctrl.reset=true;break
    case 'camera':
      data.view=(data.view+1)%3;save()
      race.flash(['Chase','Wide chase','Bumper'][data.view]);break
  }
}
function shortcut(code){
  if(code==='Escape'||code==='Backspace'){
    if(dialog||screen!=='home')back()
    return
  }
  if(dialog){
    if(code==='Enter'){
      if(dialog==='profile')handle('saveName')
      else if(dialog==='party'||dialog==='invite')handle($('code')?.value?'join':'create')
      else if(dialog==='pause')resume()
      else if(dialog==='settings'||dialog==='controls'||dialog==='qr')back()
    }
    return
  }
  if(code==='KeyM'){handle('mute');return}
  if(code==='KeyF'){handle('full');return}
  if(screen==='race'){
    const action={KeyR:'recover',KeyC:'camera',KeyP:'pause'}[code]
    if(action)handle(action);return
  }
  const next=['KeyE','ArrowRight','ArrowDown'].includes(code)?1:['KeyQ','ArrowLeft','ArrowUp'].includes(code)?-1:0
  if(screen==='home'){
    if(next)mark(toggle(selected,next,UI.mainMenu.length))
    if(code==='Enter'||code==='Space')handle(UI.mainMenu[selected][0])
  }else if(['cars','stages','paint'].includes(screen)){
    if(next)handle(({cars:'model',stages:'course',paint:'color'})[screen]+':'+toggle(choice,next,screen==='paint'?paints.length:4))
    else if(code==='Enter')handle(({cars:'selectCar',stages:'selectStage',paint:'applyPaint'})[screen])
  }else if(screen==='garage'){
    const choice={Digit1:'cars',Digit2:'paint',Digit3:'stages',Enter:'play'}[code]
    if(choice)handle(choice)
  }else if(screen==='lobby'&&code==='Enter'){
    if(!party.host)party.ready()
    else if(party.canStart)party.start()
  }else if(screen==='results'&&code==='Enter'){
    if(!race.party)handle('retry')
    else if(party.host&&party.room.phase==='results')handle('rematch')
  }
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-do]')
  if(btn&&!btn.disabled){
    if(e.detail)btn.blur()
    handle(btn.dataset.do)
  }else if(e.target.classList.contains('veil'))back()
})
document.addEventListener('input',e=>{if(e.target.dataset.opt)applySetting(e.target)})
document.addEventListener('pointerover',e=>{
  const node=e.target.closest('.menuItem')
  if(node&&!dialog&&e.pointerType==='mouse')mark(UI.mainMenu.findIndex(v=>v[0]===node.dataset.do))
})
document.addEventListener('focusin',e=>{
  const node=e.target.closest('.menuItem')
  if(node&&!dialog)mark(UI.mainMenu.findIndex(v=>v[0]===node.dataset.do))
})
document.addEventListener('pointerdown',e=>{
  document.body.classList.remove('usingPad')
  audio.unlock()
  if(screen==='race'&&!dialog)ctrl.down(e)
  if(bay&&e.target.id==='orbit'){
    drag={x:e.clientX,y:e.clientY,angle:bay.angle,height:bay.height}
    e.target.setPointerCapture(e.pointerId)
  }
})
document.addEventListener('pointermove',e=>{
  if(!drag||!bay)return
  bay.angle=drag.angle+(e.clientX-drag.x)*.008
  bay.height=clamp(drag.height+(e.clientY-drag.y)*.012,1.02,4.45)
  bay.draw()
})
for(const name of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(name,e=>{ctrl.up(e);drag=null})
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return
  if(!e.repeat)audio.unlock()
  if(e.target.closest('input,select')&&!['Escape','Enter'].includes(e.code))return
  if(e.target.closest('button')&&(e.code==='Enter'||e.code==='Space')&&screen!=='race')return
  if(e.target.closest('button')&&dialog&&(e.code==='Enter'||e.code==='Space'))return
  if(['Space','Backspace','Enter','ArrowDown','ArrowUp','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault()
  if((screen==='race'||screen==='loading')&&!dialog)ctrl.keys.add(e.code)
  if(!e.repeat)shortcut(e.code)
})
document.addEventListener('keyup',e=>ctrl.keys.delete(e.code))
function blur(){
  ctrl.clear()
  if(screen==='race'&&!race?.party&&!dialog)pause()
}
window.addEventListener('blur',blur)
document.addEventListener('visibilitychange',()=>{if(document.hidden)blur()})
document.addEventListener('fullscreenchange',()=>{
  const b=ui.querySelector('[data-do=full]')
  if(b)b.innerHTML=icon(UI.fullscreen())
})
window.addEventListener('resize',()=>{
  if(!gfx)return
  gfx.resize()
  if(screen==='garage'||screen==='paint')bay?.draw()
  if(race?.world){if(race.done)race.world.finish(race.a);else race.draw(0)}
})
window.addEventListener('pagehide',()=>{if(party.connected)party.leave()})
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();home();notify('Graphics interrupted. Reload the tab to restart.')
})
function padMenu(code){
  const root=dialog?overlay:ui
  const current=document.activeElement
  if(code==='Escape')return back()
  if(!dialog&&['home','paint','cars','stages'].includes(screen))return shortcut(code)
  if(code==='Enter'){
    if(root.contains(current)&&current.matches('button,input[type=checkbox]'))return current.click()
    return shortcut(code)
  }
  const delta=code==='ArrowRight'||code==='ArrowDown'?1:-1
  if(code==='ArrowRight'||code==='ArrowLeft'){
    if(current.matches('select')){
      current.selectedIndex=toggle(current.selectedIndex,delta,current.options.length)
      return applySetting(current)
    }
    if(current.matches('input[type=range]')){
      current.value=+current.value+delta*.1
      return applySetting(current)
    }
  }
  const items=Array.from(root.querySelectorAll('button:enabled,select,input[type=checkbox],input[type=range]'))
    .filter(b=>b.offsetWidth>0&&!b.closest('header'))
  if(!items.length)return
  const i=items.indexOf(current)
  const next=items[i<0?(delta>0?0:items.length-1):toggle(i,delta,items.length)]
  next.focus({preventScroll:true})
  next.scrollIntoView({block:'nearest'})
  audio.cue('move')
}
function gamepad(){
  const pad=readPad()
  if(!pad)return
  const actions={0:'Enter',1:'Escape',9:'Enter',12:'ArrowUp',13:'ArrowDown',14:'ArrowLeft',15:'ArrowRight'}
  for(const i of [0,1,9,12,13,14,15]){
    if(pad.buttons[i]?.pressed&&!padActions[i]){
      audio.unlock()
      document.body.classList.add('usingPad')
      if(i===9)shortcut('Enter')
      else padMenu(actions[i])
      if(i===9)ctrl.buttons[9]=true
    }
    padActions[i]=pad.buttons[i]?.pressed
  }
}
let refresh=0
function loop(now){
  const dt=clamp((now-previous)/1000,0,.25)
  previous=now
  if(screen==='race'){
    race.run(dt,ctrl)
    if(race?.a.finished&&!race.party)finish()
  }else if(screen==='results'&&race?.party&&now>refresh){
    refresh=now+250;refreshResults()
  }
  if(screen!=='race'||dialog)gamepad()
  requestAnimationFrame(loop)
}
home()
const code=new URL(location.href).searchParams.get('party')
if(code)showDialog('invite',UI.partyForm(data,code.slice(0,6)))
requestAnimationFrame(loop)

