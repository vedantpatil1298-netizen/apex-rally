import {slots,details,costs,part,fit,specFor} from './tuning.js'
import {spawn,step} from './physics.js'
import {header,money,btn} from './ui.js'
import {photos} from './parts.js'

// Benchmark every build on the same flat, dry straight.
const flat={cfg:{mu:1.26,surface:'Tarmac'},splits:[500,1000],length:1500,half:6,wall:()=>6,
  at(d,o){Object.assign(o,{h:0,g:0,bank:0,k:0,crown:0,x:0,y:0,z:-d})},
  point(d,x,y,o){this.at(d,o)}}
function stats(id,code){
  const s=specFor(id,code)
  const a=spawn(flat,id,0,false,code)
  while(a.speed<100/3.6&&a.time<15)step(flat,a,{gas:1})
  return [s.score,s.power,+a.time.toFixed(2),s.top,Math.round(s.grip*75),Math.round(s.brakeGain*s.grip*70),s.mass]
}
const rows=[['Rating',1100,''],['Power',800,' hp'],['0–100',8,' s'],['Top speed',300,' km/h'],['Grip',115,''],['Braking',130,''],['Weight',1700,' kg']]
export function performancePage(p,i,n,g){
  const id=p.car,code=p.builds[id],next=fit(code,i,n),spec=specFor(id,code)
  const current=part(code,i),owned=k=>p.admin||!!(p.parts[id][i]&(1<<k))
  const price=costs[n],canBuy=p.credits>=price
  const before=stats(id,code),after=stats(id,next)
  const pics=photos(g,i,slots[i].length)
  const name=k=>k?slots[i][k]:'Stock'
  const tier=n>3?'Engine swap':n?['','Common','Rare','Epic'][n]+' · Tier '+n:'Factory'
  return `<div class="page tune">
    ${header('Customize','back',money(p.credits))}
    <div class="tuneCar">${spec.name} · ${spec.drive}</div>

    <div class="tuneStats">${rows.map(([key,max,unit],j)=>{
      const a=before[j],b=after[j],inverse=j===2||j===6
      const value=x=>Math.min(100,100*(inverse?1-x/max:x/max))
      return `<div><b>${key}</b><i><em style="width:${value(b)}%"></em><u style="width:${value(a)}%"></u></i><span>${a}${unit}${a===b?'':`<strong class="${value(b)>value(a)?'gain':'loss'}"> → ${b}${unit}</strong>`}</span></div>`
    }).join('')}</div>
    <section class="tuneControls">
    <div class="tuneTabs"><button data-do="paint">Looks</button><button class="chosen">Performance</button></div>
    <div class="partSlots">${slots.map(([label],j)=>`<button data-do="slot:${j}" aria-pressed="${i===j}">${label}</button>`).join('')}</div>
    <div class="partInfo"><div><h3>${name(n)} <small>${tier}</small></h3>
    <p>${!n?'Restore the original factory part.':i===4?['','Gravel and dirt','Snow','Tarmac'][n]+' · 5.5% extra grip on matching surfaces.':i===0&&n>3?'Engine swap · '+after[1]+' hp · '+specFor(id,next).torque+' Nm':details[i]}</p></div>
    ${btn('install',current===n?'✓ Equipped':owned(n)?'Equip':canBuy?'Buy & equip · '+price+' CR':'Need '+(price-p.credits)+' more CR','',current===n?'installed':'primary',current===n||(!owned(n)&&!canBuy))}</div>
    <div class="partCards">${pics.map((src,k)=>`<button data-do="part:${k}" aria-pressed="${n===k}" style="--tier:${['#bbc3ca','#f5f7ff','#409aff','#b277ff'][Math.min(3,k)]}">
    <img src="${src}" alt=""><b>${current===k?'✓':owned(k)?'Owned':costs[k]+' CR'}</b><span>${name(k)}</span></button>`).join('')}</div>
    <div class="tuneKeys">Q / E &nbsp; Category　 ← / → &nbsp; Part　 Enter &nbsp; Buy or equip　 R &nbsp; Looks</div>
    </section></div>`
}
