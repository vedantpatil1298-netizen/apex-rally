import {minePoint} from './gunnery.js'
import {icon} from './ui.js'
import {powers,boosts,lootNames,drifting,ROCKET,GUN} from './battle.js'

const setText=(el,value)=>{if(el.textContent!==value)el.textContent=value}
const button=(p,gamepad)=>`<button class="${p.icon}" data-do="power:${p.id}" id="use${p.id}" aria-label="${p.name}" title="${p.tip}">
  ${icon(p.icon)}<span>${p.name}</span><kbd>${gamepad?p.pad:p.key}</kbd><b></b><i></i></button>`
export const powerDock=(gamepad,race)=>`<div class="powerDock" aria-label="Race powers">
  ${powers.slice(0,race.battle?2:1).map(p=>button(p,gamepad)).join('')}
</div>
<div class="battleNotice" id="alert" role="status"></div>`

const events=['pickups','shield','nitro','incoming','mineWait','rocketWait','hit','wreck','blocked','deflected','directHit','kos']
const lootIcons={2:'rocket',8:'mine',16:'rocket'}
function label(button,name,ico){
  if(button.getAttribute('aria-label')===name)return
  button.setAttribute('aria-label',name)
  button.querySelector('span').textContent=name
  button.querySelector('svg').outerHTML=icon(ico)
  button.className=ico
}
export class BattleHud {
  constructor(race){
    this.race=race
    this.last={...race.a}
    this.gunBursts=0
  }
  update(){
    const r=this.race,a=r.a,el=r.el
    const boost=boosts.find(b=>b.id===a.boostType)||boosts[0]
    const wait=a[boost.timer],active=a[boost.effect]>0
    const b=el.use1
    label(b,boost.name,boost.icon)
    b.disabled=wait>0||r.elapsed<0||a.wreck>0||active
    b.classList.toggle('active',active)
    b.classList.toggle('cooling',wait>0&&!active)
    setText(b.querySelector('b'),wait>0&&!active?String(Math.ceil(wait)):'')
    b.querySelector('i').style.transform='scaleX('+Math.max(0,1-wait/boost.cooldown)+')'
    if(r.battle){
      const loot=el.use2
      label(loot,lootNames[a.loot]||'Empty',lootIcons[a.loot]||'mine')
      const paired=r.party?.me.gunner
      const key=loot.querySelector('kbd')
      key.dataset.original??=key.textContent
      setText(key,paired?'Crew':key.dataset.original)
      if(r.gunner){
        const hint=a.loot===8?(minePoint(r.track,a,r.aim)?'Tap or E to plant mine':'Aim down at the road · 2–16 m'):'Drag to aim · Click / tap or E to fire'
        setText(el.aimTip,'Co-driver · '+hint)
      }
      loot.disabled=!!paired||!a.loot||r.elapsed<0||a.wreck>0
      loot.querySelector('i').hidden=!a.loot
      if(el.armor.dataset.level!==String(a.armor))el.armor.dataset.level=a.armor
      el.armor.classList.toggle('covered',a.shield>0)
      setText(el.takedowns,a.kos+' KO')
    }
    const warning=a.wreck?'Wrecked · Rejoining in '+a.wreck.toFixed(1)+' s':
      a.blocked?'Hit blocked':a.incoming&&!a.shield?'Rocket incoming':
      a.hit?'Armor hit':a.shield?'Shield · '+a.shield.toFixed(1)+' s':
      a.nitro?'Nitrous':a.gripTime?'Extra grip':drifting(a)?'Drift · 2× recharge':''
    setText(el.alert,warning)
    el.alert.classList.toggle('danger',!!(a.wreck||a.hit||(a.incoming&&!a.shield)))
    for(const k of events){
      const triggered=(k==='pickups'||k==='kos')?a[k]>this.last[k]:a[k]>0&&!this.last[k]
      if(triggered){
        r.audio.cue(k)
        if(k==='pickups')r.flash(a.loot?(lootNames[a.loot]+' ready · −3 s cooldown'):'−3 s cooldown')
        if(k==='directHit')r.flash('Direct hit')
        if(k==='deflected')r.flash('Attack blocked')
        if(k==='kos')r.flash('Knockout · +100 CR')
      }
      this.last[k]=a[k]
    }
    const bursts=a.machineGun>0?Math.ceil(a.machineGun/.4):0
    if(bursts&&bursts!==this.gunBursts)r.audio.cue('machineGun')
    this.gunBursts=bursts
    if(this.rocketCheck&&a.time>=this.rocketCheck){
      if(!a.rocketWait&&!a.loot)r.flash('No target within range')
      this.rocketCheck=0
    }
  }
  request(mask){
    const a=this.race.a
    if((mask&ROCKET)&&a.loot===ROCKET&&!a.wreck)this.rocketCheck=a.time+.25
  }
}
