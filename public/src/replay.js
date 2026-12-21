import {CRASH_SECONDS} from './physics.js'

const capacity=80, approach=1.8
const continuous=['x','y','z','heading','dist','offset','speed','side','yaw','pitch','roll','bodyPitch','bodyRoll','heave','jumpHeight','steer','time','rpm','skid','offroad','throttle','brake']
const jokes=[
  'The road turned. You had other plans.',
  'Your co-driver just opened the bus timetable.',
  'That shortcut was a little too short.',
  'The brakes would love to be included.',
  'Good news. The horn still works.',
  'The pit crew just cancelled lunch.'
]
function pose(out,a,b,f){
  Object.assign(out,a)
  for(const k of continuous)out[k]=a[k]+(b[k]-a[k])*f
}

// Bounded history of poses, never video frames. Reuse slots on long stages.
export class CrashReplay {
  constructor(){
    this.frames=[]
    this.clear()
  }
  clear(){
    this.count=this.head=0
    this.last=-1
    this.active=false
  }
  capture(a,rivals,force=false){
    if(!force && a.time-this.last<.03)return
    this.last=a.time
    const frame=this.frames[this.head]??={car:{},others:[]}
    Object.assign(frame.car,a)
    for(let i=0;i<rivals.length;i++)Object.assign(frame.others[i]??={},rivals[i].state)
    this.head=(this.head+1)%capacity
    this.count=Math.min(capacity,this.count+1)
  }
  at(i){return this.frames[(this.head-this.count+i+capacity)%capacity]}
  start(track,a,rivals){
    this.capture(a,rivals,true)
    this.active=true
    this.sounded=false
    this.burst=false
    this.end=a.time
    this.car={}
    this.rivals=rivals.map(r=>({...r,state:{}}))
    const side=a.offset>=0?-1:1
    this.camera=track.point(a.dist+8,side*track.half*.78,2.3)
    this.joke=jokes[(a.hits+Math.floor(a.dist/23))%jokes.length]
    this.destination=a.checkpoint?'Checkpoint '+(track.splits.indexOf(a.checkpoint)+1):'Start line'
  }
  sample(left){
    const elapsed=CRASH_SECONDS-left
    // Run up at normal speed, then stretch the last half second of motion.
    const t=elapsed-.5
    const relative=t<1.3?t-approach:(t-2.45)*(.5/1.15)
    const stamp=this.end+Math.min(0,relative)
    let i=0
    while(i+2<this.count && this.at(i+1).car.time<stamp)i++
    const a=this.at(i),b=this.at(Math.min(i+1,this.count-1))
    const f=Math.max(0,Math.min(1,(stamp-a.car.time)/Math.max(.0001,b.car.time-a.car.time)))
    pose(this.car,a.car,b.car,f)
    this.rivals.forEach((r,j)=>pose(r.state,a.others[j],b.others[j],f))
    this.phase=t<0?'impact':t<2.85?'film':'message'
    this.hit=t>=2.45
    if(this.hit){
      const kick=Math.sin((t-2.45)*16)*Math.exp(-(t-2.45)*7)
      this.car.bodyPitch-=kick*.13
      this.car.heave-=kick*.085
      this.car.speed=0
    }
    this.slow=t>=1.3
    return this
  }
}
