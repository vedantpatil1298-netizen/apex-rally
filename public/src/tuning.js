import {cars} from './data.js'
export const slots=[
 ['Engine','Stage 1','Stage 2','Stage 3','1.3 Eight-valve','1.6 Narrow-angle','1.3 Pushrod four','2.0 Turbo four','2.3 Sixteen-valve','1.8 Bi-turbo','3.0 V6','4.0 V8'],
 ['Turbo','Street turbo','Sport turbo','Race turbo'],
 ['Exhaust','Sport exhaust','Straight pipe','Titanium'],
 ['Gearbox','Close ratio','Dog box','Sequential'],
 ['Suspension','Gravel coilovers','Snow coilovers','Tarmac coilovers'],
 ['Compound','Hard compound','Medium compound','Soft compound'],
 ['Brakes','Sport brakes','Rally brakes','Carbon ceramic'],
 ['Drivetrain','Front bias','Rear bias','Limited slip'],
 ['Weight','Stripped','Lightweight','Carbon']
]
export const details=[
 'Cams and compression raise power and torque.',
 'Higher boost pulls harder at high speed.',
 'Less restriction improves power and cuts weight.',
 'Faster shifts shorten the gap in acceleration.',
 'Stiffer springs reduce roll and settle the chassis faster.',
 'Softer rubber adds cornering and braking grip.',
 'Stronger brakes shorten stopping distances.',
 'Change how the car puts power down on corner exit.',
 'Remove mass for quicker acceleration and braking.'
]
export const costs=[0,400,900,1550,1750,1900,2050,2280,2350,2800,3400,4200]
// Four engine bits and two bits per other slot fit exactly in a Float32 race snapshot.
export function part(code,i){return i?(code>>>(2*i+2))&3:code&15}
export function fit(code,i,n){
  const shift=i?2*i+2:0
  return (code&~((i?3:15)<<shift))|(n<<shift)
}
export const validBuild=n=>Number.isInteger(n)&&n>=0&&n<1048576&&part(n,0)<slots[0].length?n:0
export function purchase(p,i,n){
  const id=p.car
  if(!slots[i]?.[n]||(!p.admin&&!p.owned.includes(id)))return false
  if(n&&!p.admin&&!(p.parts[id][i]&(1<<n))){
    if(p.credits<costs[n])return false
    p.credits-=costs[n]
    p.parts[id][i]|=1<<n
  }
  p.builds[id]=fit(p.builds[id],i,n)
  return true
}
const cache=new Map()
export function specFor(id,code=0){
  const key=id*1048576+code
  if(cache.has(key))return cache.get(key)
  const c=cars[id]
  const [engine,turbo,exhaust,box,springs,rubber,brakes,diff,weight]=slots.map((_,i)=>part(code,i))
  const gain=[0,.045,.09,.14,.145,.16,.155,.19,.205,.23,.25,.29][engine]
  const extra=[0,0,0,0,-24,-12,-28,4,10,14,25,48][engine]
  const mass=Math.round(c.mass*(1-.03*weight)-exhaust*4+extra)
  const power=Math.round(c.power*(1+gain+.04*turbo+.017*exhaust))
  const top=c.top+Math.round(gain*76)+turbo*4+exhaust
  const traction=[0,.025,.012,.05][diff]
  const spec={...c,mass,power,top,torque:Math.round(c.torque*(power/c.power+turbo*.006)),
    accel:c.accel*Math.sqrt(power/c.power*c.mass/mass)*(1+traction),
    grip:c.grip*(1+rubber*.033+springs*.012+traction),
    brakeGain:1+.065*brakes+.012*weight,shiftTime:.14-box*.027,
    springs,stiffness:1+springs*.16,balance:c.balance*[1,1.08,.91,1.04][diff],
    bias:[0,.025,-.025,0][diff],score:c.score+Math.round((power/c.power-1)*125+rubber*4+springs*3+brakes*3+box*3+weight*4+diff*3)}
  if(cache.size>=512)cache.clear()
  cache.set(key,spec)
  return spec
}
