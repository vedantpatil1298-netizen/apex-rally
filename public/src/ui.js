import {cars,paints,stages,km,timeText} from './data.js'
import {specFor} from './tuning.js'
import {prices} from './profiles.js'
import {powers,boosts} from './battle.js'
const paths={
 wipe:'<path d="M2 7Q12 2 22 7L19 17Q12 14 5 17Z M6 20L15 11 M11 14L17 8" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>',
 battle:'<path d="M13.5 1 2 14h7l-1 9L22 9h-9z"/>',
 nitro:'<path d="M2 15 12 5l10 10M2 22l10-10 10 10" fill="none" stroke="currentColor" stroke-width="3.2"/>',
 rocket:'<path fill-rule="evenodd" d="M8 10C11 4 17 2 22 2c0 5-2 11-8 14l-6-6Zm6-2a2 2 0 1 0 4 0 2 2 0 0 0-4 0ZM7 9l-5 1 5-5 5-.8Zm8 8-1 5 5-5 .8-5ZM6 12l6 6-2 2-6-6zm-3 4 5 5-7 2z"/>',
 shield:'<path fill-rule="evenodd" d="M12 1 22 5v6c0 5-4 9-10 12C6 20 2 16 2 11V5zm0 3L5 7v4c0 3.4 3 6.9 7 9V4z"/>',
 mine:'<path d="M10.5 1h3v5h-3zm-8 5L5 4l3 4-2 2zm19 0L19 4l-3 4 2 2zM1 18a11 11 0 0 1 22 0zM1 19h22v3H1z"/>',
 play:'<path d="M5 3.2c0-1.1 1-1.6 1.97-1.04L22 10.88c.91.51.91 1.73 0 2.28l-15.03 8.7C6 22.41 5 21.8 5 20.78z"/>',
 team:'<circle cx="9.1" cy="7.5" r="4.68"/><path d="M.5 21v-1.9c0-3.27 3.73-5.52 8.6-5.52 4.79 0 8.5 2.25 8.5 5.52V21zM14.6 3.8c3.4-1.9 7.3.3 7.3 3.9 0 3.6-4.2 5.73-7.22 3.68a6.9 6.9 0 0 0-.08-7.58zm1 9.9c4.2-.15 8 2.07 8 5.3v2h-4.15v-2.09c0-2.28-1.61-4.08-3.85-5.21Z"/>',
 garage:'<path d="M1 7 12 1 23 7v15h-3V9H4v13H1zM5 10h14v1H5zm1.8 3h10.4l1.8 5v4h-2.8v-2H7.8v2H5v-4zm1.45 1.2-1 2.8h9.5l-1-2.8zM7 18v1h2v-1zm8 0v1h2v-1z" fill-rule="evenodd"/>',
 road:'<path d="M16 1c-3.1 0-5.4 2.35-5.4 5.3 0 3.2 5.4 8.5 5.4 8.5s5.4-5.3 5.4-8.5C21.4 3.35 19.1 1 16 1zm0 3a2.16 2.16 0 1 1 0 4.32A2.16 2.16 0 0 1 16 4zM9.5 8.3c-4.13.9-7.04 2.26-6.97 4.48.11 2.9 9.54 3.18 9.54 5C12.07 19.28 2.1 21.36.5 23h17.3c9.46-8.39-12.69-8.55-11.86-11.29.26-.83 2.96-1.3 4.4-1.7z" fill-rule="evenodd"/>',
 trophy:'<path d="M5 2h14v2h4v3.15c0 4.05-2.86 6.77-6.47 7.05-.72.96-1.9 1.68-3.03 1.79V19h4v3h-11v-3h4v-3.01c-1.13-.11-2.31-.83-3.03-1.79C3.86 13.92 1 11.2 1 7.15V4h4zm0 4.4H3.3c0 2.71 1.05 4.29 2.87 5C5.5 9.78 5.12 8.28 5 6.4zm14 0c-.12 1.88-.5 3.38-1.17 5 1.82-.71 2.87-2.29 2.87-5z" fill-rule="evenodd"/>',
 gear:'<path fill-rule="evenodd" d="M9.85 1h4.3l.62 2.81c.69.2 1.37.49 1.99.85l2.49-1.5 2.91 3-1.46 2.43c.34.63.59 1.24.77 1.9l2.53.52v3.72l-2.81.57c-.19.56-.43 1.1-.74 1.63l1.32 2.18-2.91 2.92-2.44-1.45c-.53.28-1.09.52-1.67.71L14.2 24H9.8l-.55-2.71c-.58-.19-1.14-.43-1.67-.71l-2.44 1.45-2.91-2.92 1.32-2.18a9.8 9.8 0 0 1-.74-1.63L0 14.73v-3.72l2.53-.52c.18-.66.43-1.27.77-1.9L1.84 6.16l2.91-3 2.49 1.5c.62-.36 1.3-.65 1.99-.85zm2.15 7.1a4.4 4.4 0 1 0 0 8.8 4.4 4.4 0 0 0 0-8.8z"/>',
 invite:'<circle cx="8" cy="7.5" r="4.48"/><path d="M0 21v-2c0-3.18 3.27-5.31 8-5.31s8 2.13 8 5.31v2zm18-15h2.6v3.4H24V12h-3.4v3.4H18V12h-3.4V9.4H18z"/>',
 control:'<path fill-rule="evenodd" d="M5.4 5.05c2-.83 3.4.06 6.6.06 3.3 0 4.5-.87 6.6-.06 3.3 1.27 5.68 10.1 4.4 12.74-1.54 3.18-5.17.88-7.41-2H8.41C6.17 18.67 2.54 20.97 1 17.79-.28 15.15 2.1 6.32 5.4 5.05zM6 7.8v1.98H4v1.91h2v2h1.9v-2h2V9.78h-2V7.8zm10.03 3.1a1.29 1.29 0 1 0 .1 2.58 1.29 1.29 0 1 0-.1-2.58zm2.78-2.72a1.29 1.29 0 1 0 .1 2.58 1.29 1.29 0 1 0-.1-2.58z"/>',
 audio:'<path d="M2 8h4l6-5v18l-6-5H2z"/><path d="M15 8a5.5 5.5 0 0 1 0 8m3-11a9 9 0 0 1 0 14" stroke="currentColor" stroke-width="2.4" fill="none"/>',
 mute:'<path d="M2 8h4l6-5v18l-6-5H2z"/><path d="m15 9 7 7m0-7-7 7" stroke="currentColor" stroke-width="2.6"/>',
 full:'<path d="M2 2h8v3H5v5H2zm20 0v8h-3V5h-5V2zM2 22v-8h3v5h5v3zm20 0h-8v-3h5v-5h3z"/>',
 exit:'<path d="M10 10H2V7h5V2h3zm4 0V2h3v5h5v3zM10 14v8H7v-5H2v-3zm4 0h8v3h-5v5h-3z"/>',
 chev:'<path d="m7 3 9 9-9 9" stroke="currentColor" stroke-width="3.5" fill="none"/>',
 back:'<path d="m15 3-9 9 9 9" stroke="currentColor" stroke-width="3.5" fill="none"/>',
 next:'<path d="m2 4 8 8-8 8m10-16 8 8-8 8" stroke="currentColor" stroke-width="3.6" fill="none"/>',
 close:'<path d="M4 4l16 16m0-16L4 20" stroke="currentColor" stroke-width="3" fill="none"/>',
 check:'<path d="m3 12 6 6L21 5" stroke="currentColor" stroke-width="3" fill="none"/>',
 pause:'<path d="M5 3h5v18H5zm9 0h5v18h-5z"/>',
 stop:'<path d="M3 3h18v18H3z"/>',
 restart:'<path d="M3.4 8a9 9 0 1 1 0 8M3 3v6h6" fill="none" stroke-width="2.65" stroke="currentColor"/>',
 cam:'<path fill-rule="evenodd" d="M1 6h5l2-3h8l2 3h5v15H1zm11 2a5.45 5.45 0 1 0 0 10.9 5.45 5.45 0 1 0 0-10.9zM12 10a3.45 3.45 0 1 1 0 6.9A3.45 3.45 0 1 1 12 10z"/>',
 flag:'<path d="M3 2h2v21H3zm3 0h16v12H6zm0 0v4h4V2zm8 0v4h4V2zm-4 4v4h4V6zm8 0v4h4V6zM6 10v4h4v-4zm8 0v4h4v-4z" fill-rule="evenodd"/>',
 clock:'<g fill="none" stroke="currentColor" stroke-width="2.3"><circle cx="12" cy="13.5" r="8.4"/><path d="M8.5 1h7M12 13.5l4.5-4.5M18.5 6.5l2.4-2.4"/></g>',
 sun:'<circle cx="12" cy="12" r="5.4"/><path d="M11 1h2v4h-2zm0 18h2v4h-2zM1 11h4v2H1zm18 0h4v2h-4zM3.51 5l1.47-1.42 2.78 2.77-1.41 1.42zm12.73 12.68 1.42-1.42 2.8 2.79-1.43 1.46zM3.51 19l2.84-2.77 1.41 1.42-2.78 2.77zm12.73-12.68 2.8-2.79 1.43 1.46-2.8 2.79z"/>',
 car:'<path fill-rule="evenodd" d="M5 4h14l2.16 6H24v2l-1.6.6V21h-3.5v-2h-14v2H1.5v-8.4L0 12v-2h2.84zm1.63 2-1.52 5h13.78l-1.52-5zM4 13.5v2.4h4v-2.4zm12 0v2.4h4v-2.4z"/>',
 paint:'<path d="M5 3h6v3H5zm1 5h4l4 4v10H2V12zm8-4 8-3v2l-8 2zm0 3 8 1v2l-8-2z"/>',
 share:'<path d="M12 15V3M6.5 8.5l5.5-5.5 5.5 5.5M5 11H3v10h18V11h-2" stroke="currentColor" fill="none" stroke-width="2.5" stroke-linejoin="round"/>',
 copy:'<path d="M9 8h12v14H9zM5 16H3V2h12v2" fill="none" stroke="currentColor" stroke-width="2.4"/>',
 plus:'<path d="M3 10.5h7.5V3h3v7.5H21v3h-7.5V21h-3v-7.5H3z"/>',
 gearstick:'<path d="M4 6v13m8-13v13m8-13v6H4" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="4" cy="5" r="3"/><circle cx="12" cy="5" r="3"/><circle cx="20" cy="5" r="3"/>',
 link:'<path stroke="currentColor" stroke-width="2.7" fill="none" d="m9 15 6-6m-3-2 3-3a4.3 4.3 0 0 1 6 6l-3 3M12 17l-3 3a4.3 4.3 0 1 1-6-6l3-3"/>',
 lock:'<rect x="4" y="10" width="16" height="12" rx="2"/><path stroke="currentColor" stroke-width="3" fill="none" d="M7 12V7a5 5 0 0 1 10 0v5"/>',
 up:'<path d="m3 16 9-9 9 9" fill="none" stroke="currentColor" stroke-width="3.6"/>',
 down:'<path d="m3 8 9 9 9-9" fill="none" stroke="currentColor" stroke-width="3.6"/>'
}
export const icon=(name,cls='')=>`<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${paths[name]}</svg>`
export const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll('>','&gt;')
export const pad=n=>String(n).padStart(2,'0')
export const badge=car=>`<span class="badge g${car.group}"><b>${car.group}</b><span>${car.score}</span></span>`
export const btn=(action,text,ico='',style='',disabled=false)=>`<button class="btn ${style}" data-do="${action}" ${disabled?'disabled':''}>${ico?icon(ico):''}${text}</button>`
export const square=(action,ico,label,cls='')=>`<button class="square ${cls}" data-do="${action}" aria-label="${label}" title="${label}">${icon(ico)}</button>`
export const thumb=id=>`<div class="pic pic${id}"></div>`
export const money=n=>`<span class="money"><i>CR</i> ${n.toLocaleString('en-US')}</span>`
export const header=(label,action='back',trail='')=>`<header>${square(action,'back','Back')}<h2>${label}</h2>${trail}</header>`
export const modal=(title,body,close='close')=>`<div class="veil"><section role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h2>${title}</h2>${square(close,'close','Close')}</header>${body}</section></div>`
export const controls=()=>`<div class="keylist">${[['Accelerate','W','↑'],['Brake / hold to reverse','S','↓'],['Steer','A D','← →'],['Handbrake','Space'],['Recover (+2 s)','R'],['Change camera','C'],['Wipe windshield','V'],['Cockpit free look','Drag'],['Look back','B'],['Pause / menu','Esc'],['Mute','M']].map(([label,...keys])=>`<div>${label}<span>${keys.map(k=>`<kbd>${k}</kbd>`).join(' / ')}</span></div>`).join('')}</div>
  <p>On a gamepad, use the left stick, triggers and A for the handbrake. On phones, use the on-screen buttons.</p>
  <small>Battle Rally</small>
  ${powerGuide()}
  <p>Turn 1 is tight and 6 is a fast sweep. A red brake alert shows the suggested entry speed. Accelerate as the road opens up.</p>`

export const helmet=()=>`<svg class="helmet" viewBox="0 0 64 64" aria-hidden="true">
  <path d="M5 34C5 17 15 8 31 7c15 0 24 10 26 25l2 15c0 4-6 7-12 7L12 52Z" fill="#1a2231"/>
  <path d="M7 33C7 19 16 9 31 9c11 0 19 5 23 14H32l-6 5-4 7 5 7 16 1 12-4 2 9-10 4-36-3z" fill="#f7faff"/>
  <path d="m33 26 22 .2 1.1 9.9-13.5 4.6L28 39l-3-5z" fill="#172130"/>
  <path d="m34.5 27 18-1-9 3-8 9-7-2 1-5z" fill="#4c667d"/>
  <path d="M8 29Q12 8 34 10l10 5-10-1-18 14 7 11 16 3-13 4-15-3z" fill="#f6b500"/>
  <path d="M7 32 9 24l14-10-10 13 5 10 14 6-22-4zM41 45l11-3 .5 2-11 3zm-4 5 18-5v2l-10 4z" fill="#2d3546"/>
  <circle cx="26" cy="29" r="4.2" fill="#0a1321"/><circle cx="26" cy="29" r="1.7" fill="#98a1b2"/>
  <path d="m13 51 31 2-6 4-25-2z" fill="#42485a"/>
</svg>`
const logo= `<h1 class="logo" aria-label="Vedant's Rally Game">
<svg viewBox="0 0 340 155" role="img" aria-hidden="true">
 <g font-family="Montserrat,Arial,sans-serif" font-weight="900" font-style="italic">
  <text x="9" y="70" font-size="67" textLength="319" lengthAdjust="spacingAndGlyphs" fill="currentColor">VEDANT'S</text>
  <text x="5" y="143" font-size="57" textLength="324" lengthAdjust="spacingAndGlyphs" fill="var(--gold)">RALLY GAME</text>
 </g>
</svg></h1>`
export const mainMenu=[['play','Play','play'],['battle','Battle Rally','battle'],['party','Multiplayer','team'],['garage','My Garage','garage'],['stages','Stages','road'],['records','Records','trophy'],['settings','Settings','gear']]
export const level=xp=>Math.floor(xp/600)+1
export const fullscreen=()=>document.fullscreenElement?'exit':'full'
export function home(p){
  const stage=stages[p.stage]
  return `<div class="home">
    ${logo}
    <div class="account">
      <button data-do="profile" aria-label="Driver profile" class="profile">
        <span class="portrait">${helmet()}</span>
        <span class="driver"><strong>${esc(p.name)}</strong><span class="rank">LV. ${level(p.xp)}<i><b style="width:${(p.xp%600)/6}%"></b></i></span></span>
        ${money(p.credits)}
      </button>
      <button data-do="invite" class="invite">${icon('invite')}<b>Invite</b></button>
    </div>
    <nav aria-label="Main menu">${mainMenu.map(([id,label,ico],i)=>`<button class="menuItem ${i===0?'chosen':''}" data-do="${id}">${icon(ico)}<span>${label}</span>${icon('next','tail')}</button>`).join('')}</nav>
    <button class="current" data-do="stages">
      ${thumb(stage.id)}
      <span class="details"><small>Current stage</small><strong>${stage.name}</strong><span>${stage.surface}<i></i>${km(stage.length)}</span></span>${icon('chev')}
    </button>
    <aside class="utilities">
      ${btn('controls','Controls','control')}
      ${square('mute',!p.volume||p.muted?'mute':'audio',!p.volume||p.muted?'Unmute':'Mute')}
      ${square('full',fullscreen(),'Toggle fullscreen')}
    </aside>
  </div>`
}

export function stageSelect(p,chosen){
  const s=stages[chosen],best=p.best[chosen]
  return `<div class="page catalog">
    ${header('Stages','back',catalogNav('course',chosen,stages.length))}
    <div class="catalogBody">
      <div class="stageChoices">${stages.map((d,i)=>`<button data-do="course:${i}" aria-pressed="${i===chosen}">${thumb(i)}<b>${pad(i+1)}</b><div><small>${d.region}</small><strong>${d.name}</strong><span>${d.surface} · ${km(d.length)}</span></div></button>`).join('')}</div>
      <div class="infoPanel"><div><small>${s.level} · ${s.light}</small><h3>${s.name}</h3></div><div class="stats">
       ${[[s.route.length,'Corners'],[km(s.length),'Distance'],[timeText(s.gold),'Gold target'],[timeText(best?.time),'Personal best']].map(([v,k])=>`<span><b>${v}</b>${k}</span>`).join('')}</div>
      </div>
    </div>
    <footer>${btn('back','Back','back')}<div class="spacer"></div>${btn('selectStage','Select stage','check','minor')}${btn('playStage','Race','play','primary')}</footer>
  </div>`
}
export function garage(p){
  const car=specFor(p.car,p.builds[p.car])
  return `<div class="page bay">
    ${header('My garage','back',money(p.credits))}
    <div class="bayTitle"><h3>${car.name} ${badge(car)}</h3><small>${car.drive} · ${car.power} hp · ${car.type}</small></div>
    <div class="drag" id="orbit"></div>
    <div class="garageHint">Drag to look around</div>
    <footer>
      ${btn('cars','Change car','car')}
      ${btn('tune','Customize','paint')}
      ${btn('boosts','Powers','nitro')}
      ${btn('play','Drive','play','primary')}
    </footer>
  </div>`
}
export function carSelect(p,choice,photos){
  const car=specFor(choice,p.builds[choice])
  const stock=p.admin?cars:cars.slice(0,8)
  const owned=p.admin||p.owned.includes(choice),cost=prices[choice]??0
  const performance=[[car.top/23,'Top speed'],[car.accel,'Acceleration'],[(car.grip-.72)*25,'Grip'],[car.balance*8,'Handling']]
  return `<div class="page catalog vehicles">
    ${header('Change car','back',catalogNav('model',choice,stock.length))}
    <div class="catalogBody">
    <div class="stageChoices">${stock.map((c,i)=>`<button data-do="model:${i}" style="--car:${paints[p.paints[i]]?.color||c.color}" aria-pressed="${i===choice}"><b>${p.admin||p.owned.includes(i)?'OWNED':prices[i].toLocaleString('en-US')+' CR'}</b><img src="${photos[i]}" alt="${c.name}"><div>${badge(c)}<strong>${c.name}</strong></div></button>`).join('')}</div>
    <div class="specs">
      <div class="bars">${performance.map(([n,label])=>`<div>${label}<span>${Array.from({length:10},(_,i)=>`<i class="${i<Math.round(n)-1?'on':i<Math.round(n)?'last':''}"></i>`).join('')}</span></div>`).join('')}</div>
      <div class="specText"><small>${car.type} · ${car.drive}</small><h3>${car.name}</h3><p>${car.blurb}</p>
        <div class="stats">${[[car.top+' km/h','Top speed'],[car.power+' hp','Power'],[car.torque+' Nm','Torque'],[car.mass+' kg','Weight'],[car.gears,'Gears']].map(([v,k])=>`<span><b>${v}</b>${k}</span>`).join('')}</div>
      </div>
    </div></div>
    <footer>${btn('back','Back','back')}<div class="spacer"></div>${money(p.credits)}${btn('selectCar',owned?'Select car':'Buy for '+cost.toLocaleString('en-US')+' CR',owned?'check':'lock','primary',!owned&&p.credits<cost)}</footer>
  </div>`
}
export function customize(p,choice){
  const paint=paints[choice], owned=p.unlocked.includes(choice)
  return `<div class="page bay paint">${header('Customize','back',money(p.credits))}
    <div class="bayTitle"><h3>${cars[p.car].name}</h3><small>${paint.name} ${owned?'':' · '+paint.cost+' CR'}</small></div>
    <div class="drag" id="orbit"></div>
    <div class="tuneTabs"><button class="chosen">Looks</button><button data-do="tune">Performance</button></div>
    <footer>
      <div class="palette">${paints.map(({color,name},i)=>`<button style="--swatch:${color||cars[p.car].color}" title="${name}" aria-label="${name}" data-do="color:${i}" aria-pressed="${choice===i}">${!p.unlocked.includes(i)?icon('lock'):i===p.paints[p.car]?icon('check'):''}</button>`).join('')}</div>
      ${btn('applyPaint',owned?'Apply paint':'Unlock for '+paint.cost+' CR',owned?'check':'paint','primary',!owned&&p.credits<paint.cost)}
    </footer>
  </div>`
}
export function records(p,showBattles=false){
  return `<div class="page records">${header('Records', 'back', `<div class="recordTabs">${btn('records','Classic','',showBattles?'minor':'primary')}${btn('battleRecords','Battle Rally','battle',showBattles?'primary':'minor')}</div>`)}
    <div class="catalogBody">
      <div class="infoPanel"><div><small>Driver history</small><h3>${esc(p.name)}</h3></div><div class="stats">
      ${[[p.runs,'Finishes'],[p.gold,'Gold medals'],[p.wins,'Party wins'],[Math.round(p.speed*3.6)+' km/h','Top speed']].map(([v,k])=>`<span><b>${v}</b>${k}</span>`).join('')}</div></div>
      ${stages.map((d,i)=>{
        const b=(showBattles?p.battleBest:p.best)[i]
        return `<button class="recordRow" data-do="${showBattles?'battleRecord':'record'}:${i}">${thumb(i)}<div><strong>${d.name}</strong><span>${b?cars[b.car].name:d.surface+' · '+km(d.length)}</span></div><div class="target"><small>Gold target</small>${timeText(d.gold)}</div><div><small>Best time</small>${b?.time<=d.gold?icon('trophy'):''}${timeText(b?.time)}</div>${icon('play')}</button>`
      }).join('')}
    </div>
    <footer>${btn('back','Back','back')}<div class="spacer"></div><p>Records are saved in this browser.</p></footer>
  </div>`
}

const nameInput=p=>`<label class="textInput">Driver name<input id="name" maxlength="16" autocomplete="off" placeholder="Driver" value="${esc(p.name)}"></label>`
export const profile=(p,drivers,key)=>modal('Driver profiles',`
  <div class="formRow"><span>${esc(p.name)} · Level ${level(p.xp)}</span>${money(p.credits)}</div>
  <p>Each driver keeps their own credits, garage and records in this browser.</p>
  <label class="formRow">Switch driver<select id="driverSlot">${drivers.map(d=>`<option value="${d.key}" ${d.key===key?'selected':''}>${esc(d.name)} · LV. ${level(d.xp)}</option>`).join('')}</select></label>
  ${btn('switchDriver','Switch driver','team','minor')}
  <label class="textInput">New driver name<input id="newDriver" maxlength="16" autocomplete="off" placeholder="Choose a name"></label>
  ${btn('newDriver','Create profile','plus','primary')}
  <label class="textInput">Rename current driver<input id="name" maxlength="16" autocomplete="off" value="${esc(p.name)}"></label>
  ${btn('saveName','Save name','check','minor')}`)
export const boostList=p=>modal('Garage powers',`
  <p>Equip one power. Press Q, LB or tap the boost button to use it. Drifting recharges it faster.</p>
  ${boosts.map(b=>`<div class="boostRow"><span>${icon(b.icon)} <b>${b.name}</b><small>${b.tip}</small></span>
    ${btn('equip:'+b.id,p.boost===b.id?'Equipped':p.admin||p.boosts.includes(b.id)?'Equip':b.cost+' CR','',p.boost===b.id?'minor':'primary',p.boost===b.id||(!p.admin&&!p.boosts.includes(b.id)&&p.credits<b.cost))}
  </div>`).join('')}`)
const setting=(key,name,value,choices)=>`<label class="formRow">${name}<select data-opt="${key}">${choices.map(([v,title])=>`<option ${v===value?'selected':''} value="${v}">${title}</option>`).join('')}</select></label>`
function catalogNav(action,i,n){
  const label=action==='course'?'stage':'car'
  return `<div class="catalogNav">${square(action+':'+((i+n-1)%n),'back','Previous '+label)}
    <span class="pageCount">${pad(i+1)} <em>/ ${pad(n)}</em></span>
    ${square(action+':'+((i+1)%n),'chev','Next '+label)}</div>`
}
const powerGuide=()=>`<div class="powerGuide"><div class="guideHead"><span>Power</span><span>Key</span><span>Pad</span></div>${powers.map(p=>`<div class="${p.icon}">${icon(p.icon)}
  <span><b>${p.name}</b> ${p.tip}</span><kbd>${p.key}</kbd><em>${p.pad}</em></div>`).join('')}</div>`
export const battleForm=p=>modal('Battle Rally',`
  <p>Two hits wreck a car. It rejoins with a shield and fresh nitro. Fastest time wins.</p>
  ${powerGuide()}
  <p>Drift to recharge twice as fast. Collect floating loot boxes for a weapon and a 3-second boost recharge.</p>
  ${setting('stage','Stage',p.stage,stages.map((s,i)=>[i,s.name]))}
  ${setting('car','Car',p.car,cars.flatMap((c,i)=>p.admin||p.owned.includes(i)?[[i,c.name]]:[]))}
  ${btn('battleSolo','Race against bots','play','primary')}
  ${btn('battleParty','Create battle party','invite','minor')}
  <p class="error" id="partyError" role="alert"></p>`)
const toggle=(key,name,value)=>`<label class="formRow">${name}<input type="checkbox" data-opt="${key}" ${value?'checked':''}></label>`
export const settings=(p,racing=false)=>modal('Settings',`
  ${setting('quality','Graphics',p.quality,[['auto','Auto'],['high','High'],['medium','Balanced'],['low','Low power']])}
  ${setting('view','Camera',p.view,[[0,'Chase'],[1,'Wide chase'],[2,'Bumper'],[3,'Cockpit']])}
  <label class="formRow">Volume<input data-opt="volume" type="range" min="0" step=".01" max="1" value="${p.muted?0:p.volume}"></label>
  ${toggle('assist','Stability assist',p.assist)}
  ${toggle('voice','Spoken pace notes',p.voice)}
  ${toggle('touch','Always show touch controls',p.touch)}
  ${toggle('fps','Show frame rate',p.fps)}
  ${racing?'':setting('solo','Solo rival',p.solo,[['best','Best ghost'],['club','Club driver'],['pro','Pro driver'],['off','None']])}
  <p>Auto adjusts detail while you drive. Low power reduces resolution, shadows and scenery for slower devices.</p>
  ${btn('close','Done','check','primary')}`)
export const partyForm=(p,code='')=>modal(code?'Join party':'Multiplayer',`
  <p>Race with up to six drivers. Share an invite link to join the party.</p>
  ${nameInput(p)}
  ${code?'':btn('create','Create party','plus','primary')+'<div class="divider"></div>'}
  <label class="textInput">Party code<input id="code" maxlength="6" autocomplete="off" inputmode="numeric" placeholder="6-digit code" value="${esc(code)}"></label>
  ${btn('join','Join party','team',code?'primary':'minor')}
  <p class="error" id="partyError" role="alert"></p>`)
const cycle=(what,name,active,ico)=>`<div class="cycle">${active?square(what+':-1','back','Previous '+what):''}${icon(ico)}<strong>${name}</strong>${active?square(what+':1','chev','Next '+what):''}</div>`
export function lobby(p,qr,canChangeCar=true){
  const {room:r,me,host,canStart}=p
  const s=stages[r.stage]
  function seat(m){
    if(!r.battle)return ''
    if(m.driver||m.gunner||m===me||me.driver||me.gunner||m.inviteTo===me.id)return ''
    if(me.inviteTo===m.id)return `<button class="seat" data-do="cancelSeat:${m.id}">Cancel invite</button>`
    return me.inviteTo?'':`<button class="seat" data-do="inviteSeat:${m.id}">Invite co-driver</button>`
  }
  const ready=r.players.filter(m=>m.ready).length
  return `<div class="page lobby${r.players.length===6?' fullRoom':''}">
    ${header('Party lobby','leave',`<span class="pageCount">${r.players.length} <em>/ 6</em> ${icon('team')}</span>`)}
    ${p.invitations.length?'<div class="seatList">':''}
    ${p.invitations.map(m=>`<div class="seatRequest" role="status">
      <strong>${esc(m.name)} invited you to be their co-driver</strong>
      <button class="seat" data-do="acceptSeat:${m.id}">Accept seat</button>
      <button class="seat secondary" data-do="declineSeat:${m.id}">Decline</button>
    </div>`).join('')}
    ${p.invitations.length?'</div>':''}
    ${me.driver||me.gunner?`<div class="seatRequest paired" role="status"><strong>Paired · You’re the ${me.driver?'co-driver':'driver'} with ${esc(r.players.find(m=>m.id===(me.driver||me.gunner)).name)}</strong>
      <button class="seat secondary" data-do="unpairSeat:0">Unpair</button></div>`:''}
    <div class="partyGrid"><div>
      <div class="members">${r.players.map(m=>`<div><span class="portrait" style="background:${paints[m.paint]?.color||cars[m.car].color}">${helmet()}</span>
        <strong>${esc(m.name)}${m===me?' <small>You</small>':''}</strong>
        <span>${m.driver?'Co-driver · '+esc(r.players.find(d=>d.id===m.driver).name):m.gunner?'Driver · '+cars[m.car].name:cars[m.car].name}</span>${seat(m)}
        <b class="${m.ready?'ready':''}">${m.id===r.host?'Host':m.ready?'Ready':'Waiting'}</b></div>`).join('')}</div>
      <div class="share"><button data-do="qr" class="qr" aria-label="Enlarge invitation QR code" title="Enlarge invitation QR code">${qr}</button><div>
        <small>Party code</small><h3>${r.code}</h3>
        <div class="shareRow"><input aria-label="Invitation link" readonly id="shareLink" value="${esc(p.link)}">${btn('copy','Copy link','copy','minor')}${navigator.share&&!p.link.includes('127.0.0.1')?btn('share','Share','share','minor'):''}</div>
        <p>${p.link.includes('127.0.0.1')?'Loopback only. Open the link in another tab on this computer.':'Share this link or scan the code to join.'}</p>
      </div></div>
    </div>
    <div class="setup">
      <div class="partyTrack">${thumb(s.id)}<span>${s.surface} · ${km(s.length)}</span></div>
      <div class="modeSwitch" role="group" aria-label="Race mode">
        <button data-do="classicMode" aria-pressed="${!r.battle}" ${host?'':'disabled'}>${icon('flag')}Classic</button>
        <button data-do="battleMode" aria-pressed="${r.battle}" ${host?'':'disabled'}>${icon('battle')}Battle Rally</button>
      </div>
      ${cycle('stage',s.name,host,'road')}
      ${cycle('car',cars[p.driver.car].name,!me.driver&&canChangeCar,'car')}
      <p>${r.battle?'Invite a co-driver to aim and fire loot weapons. The driver steers and boosts.':'Race with contact and garage powers.'} Fastest time wins.</p>
    </div></div>
    <footer>${btn('leave','Leave party','back')}<div class="spacer"></div>
    <p>${r.players.length===1?'Waiting for another driver':ready+' of '+r.players.length+' ready'}</p>
    ${host?btn('startParty','Start race','play','primary',!canStart):btn('ready',me.ready?'Cancel ready':'Ready',me.ready?'close':'check','primary')}
    </footer>
  </div>`
}
export function results(run,p,stats){
  const party=run.party
  const finished=party?.room.phase==='results'
  const dnf=party?.me.dnf
  const pos=party?party.standings.findIndex(m=>m.id===party.driver.id)+1:run.place
  const t=run.track.cfg
  const time=party?party.me.time:run.a.time+run.a.penalty
  return `<div class="page results">
    <div class="score">
     <small>${run.battle?'Battle Rally · ':''}${t.name} · ${km(t.length)} · ${cars[run.a.car].name}</small>
     <h2>${dnf?'Retired':party&&!finished?'Finished':party||run.battle?['','Victory','2nd place','3rd place','4th place','5th place','6th place'][pos]:stats.pb?'Personal best':'Stage complete'}</h2>
     ${dnf?'':`<h3>${timeText(time)}</h3>
     <p>${stats.medal} medal · ${Math.round(run.peak*3.6)} km/h top speed${run.a.penalty?' · +'+run.a.penalty+' s recovery':''}</p>
     ${run.battle?`<div class="battleScore">${icon('rocket')}${run.a.kos} KO${run.a.kos===1?'':'s'} ${icon('battle')}${run.a.pickups} crates · +${stats.bonus} CR</div>`:''}
     <div class="rewards">+ ${money(stats.credits)}<b>+ ${stats.xp} XP</b></div>`}
    </div>
    ${party?`<div class="rankings"><small>${finished?'Final standings':'Live standings'}</small><div id="standings">${standings(party)}</div>
      ${finished?'':'<p id="timeout"></p>'}</div>`:
    `<div class="rankings"><small>Stage times</small>
    <div class="row"><span>${run.battle?'Battle best':'Personal best'}</span><b>${timeText((run.battle?p.battleBest:p.best)[t.id]?.time)}</b></div>
    <div class="row"><span>Gold target</span><b>${timeText(t.gold)}</b></div>
    ${run.rivals.filter(r=>!r.ghost).map(r=>`<div class="row"><span>${esc(r.name)}</span><b>${r.state.finished?timeText(r.state.time):'Behind'}</b></div>`).join('')}
    ${run.splits.map((s,i)=>`<div class="row"><span>Split ${i+1}</span><b>${timeText(s)}</b></div>`).join('')}</div>`}
    <footer>${btn(party?'leave':'home',party?'Leave party':'Main menu','back')}<div class="spacer"></div>
      ${party?(finished&&party.host?btn('rematch','Back to lobby','team','primary'):finished?'<p>Waiting for the host to return to the lobby.</p>':''):
        btn('retry','Retry','restart')+btn('nextStage','Next stage','play','primary')}
    </footer>
  </div>`
}
export const standings=p=>p.standings.map((m,i)=>`<div class="row ${m===p.driver?'you':''}"><span>${pad(i+1)} &nbsp; ${esc(m.name)}${m.gunner?' + '+esc(p.room.players.find(q=>q.id===m.gunner).name):''}</span>${p.room.battle?`<em>${m.kos} KO</em>`:''}<b>${m.dnf?'DNF':m.time!=null?timeText(m.time):Math.floor(m.progress/p.track.length*100)+'%'}</b></div>`).join('')
