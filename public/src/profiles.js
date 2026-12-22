import {slots,validBuild,part,fit} from './tuning.js'
import {cars,stages,paints} from './data.js'
import {boosts} from './battle.js'
export const prices=[0,1500,6200,21000,9500,3400,14500,30000]
const base='apex-rally-v1',active=base+'-current'
const valid=k=>k===base||/^apex-rally-v1-\d+$/.test(k)
export function profile(saved={}){
  const initial={name:'Driver',xp:0,credits:0,car:0,paints:[],unlocked:[0],builds:[],parts:[],owned:[0],boost:1,boosts:[1],stage:0,
    best:[],battleBest:[],runs:0,speed:0,wins:0,gold:0,view:0,volume:.54,muted:false,
    quality:'auto',fps:false,touch:false,assist:true,voice:true,solo:'best'}
  if(saved&&Array.isArray(saved.best)&&stages[saved.stage]&&cars[saved.car]){
    for(const k of Object.keys(initial))if(saved[k]!=null)initial[k]=saved[k]
    if(!saved.owned && !saved.voice)initial.voice=true
  }
  const p=initial
  p.owned=prices.flatMap((_,i)=>!i||p.owned.includes(i)?[i]:[])
  if(!p.owned.includes(p.car))p.car=0
  p.boosts=boosts.filter(b=>!b.cost||p.boosts.includes(b.id)).map(b=>b.id)
  if(!p.boosts.includes(p.boost))p.boost=1
  p.paints=cars.map((_,i)=>paints[p.paints[i]]&&p.unlocked.includes(p.paints[i])?p.paints[i]:0)
  p.parts=cars.map((_,id)=>slots.map((s,i)=>1|(Number(p.parts?.[id]?.[i])&((1<<s.length)-1))))
  p.builds=cars.map((_,id)=>{
    let code=validBuild(p.builds?.[id])
    slots.forEach((_,i)=>{if(!(p.parts[id][i]&(1<<part(code,i))))code=fit(code,i,0)})
    return code
  })
  p.best=stages.map((_,i)=>p.best[i]??null)
  p.battleBest=stages.map((_,i)=>p.battleBest[i]??null)
  return p
}
export class Profiles {
  constructor(){
    this.key=base
    this.data=profile()
    try{
      const k=localStorage.getItem(active)
      if(valid(k))this.key=k
      this.data=profile(JSON.parse(localStorage.getItem(this.key)))
    }catch{}
  }
  list(){
    const result=[]
    for(const key of Object.keys(localStorage).filter(valid).sort()){
      try{
        const {name,credits,xp}=JSON.parse(localStorage.getItem(key))
        result.push({key,name,credits,xp})
      }catch{}
    }
    return result
  }
  switch(key,name){
    if(key&&!valid(key))return
    const next=key?profile(JSON.parse(localStorage.getItem(key))):{...profile(),name}
    key||=base+'-'+Date.now()
    localStorage.setItem(key,JSON.stringify(next))
    localStorage.setItem(active,key)
    this.key=key
    Object.assign(this.data,next)
  }
  save(original){
    const d=this.data
    // A temporary garage must never become the next driver's equipment.
    const {admin,...progress}=d
    const value=original?{...progress,...original}:progress
    try{localStorage.setItem(this.key,JSON.stringify(value))}
    catch(error){
      // Keep times, purchases and XP even if storage runs short for full replays.
      const small=JSON.stringify(value,(k,v)=>k==='ghost'?undefined:v)
      localStorage.setItem(this.key,small)
      return false
    }
    return true
  }
}
