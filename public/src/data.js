// Simulation units are metres, seconds, kilograms and radians, except the route notes below.
export const cars = [
  {name:'Vortex RS', color:'#1245f6', stripe:'#ffcb03', number:7, group:'A', score:815,
   type:'Turbo saloon', drive:'AWD', power:308, torque:404, mass:1320, gears:6, top:197,
   accel:7.25, grip:1.07, balance:1, wheelbase:2.53,
   blurb:'A turbo flat-four and all-wheel drive give the Vortex a strong exit from loose gravel turns. A forgiving choice for your first run.'},
  {name:'Lynx GT', color:'#df1c2e', stripe:'#f9f4ee', number:24, group:'B', score:649,
   type:'Hot hatch', drive:'FWD', power:215, torque:252, mass:950, gears:5, top:176,
   accel:6.65, grip:1.04, balance:1.12, wheelbase:2.33,
   blurb:'Light, short and quick to turn. Ease off the throttle as you enter a bend to keep the front tyres working.'},
  {name:'Falken 6', color:'#f3f0e9', stripe:'#007970', number:46, group:'A', score:770,
   type:'Sport coupé', drive:'RWD', power:295, torque:352, mass:1190, gears:5, top:208,
   accel:6.85, grip:1.01, balance:0.94, wheelbase:2.61,
   blurb:'The straight-six drives the rear wheels. Squeeze the throttle on corner exit and countersteer to hold a long slide.'},
  {name:'Strada XR', color:'#ffbf00', stripe:'#151620', number:5, group:'S', score:944,
   type:'Group B special', drive:'AWD', power:485, torque:506, mass:1125, gears:6, top:226,
   accel:9.18, grip:1.09, balance:1.04, wheelbase:2.41,
   blurb:'A five-cylinder turbo and a short wheelbase make the Strada quick and lively. Brake early to make the most of its power.'}
]
export const paints = [
  {name:'Factory',color:null,cost:0}, {name:'Cobalt',color:'#0d4fff',cost:400},
  {name:'Vermilion',color:'#ee292c',cost:400}, {name:'Pearl',color:'#f7f5ef',cost:600},
  {name:'Carbon',color:'#212734',cost:800}, {name:'Solar',color:'#ffbd03',cost:800}
]
// [straight before corner, length of bend, degrees clockwise]
export const stages = [
  {name:'Pine Ridge', region:'Northern forest', surface:'Gravel', light:'Golden hour', level:'Easy', width:10.6, mu:1.03,
   gold:61, seed:85, rise:1, end:118, route:[
    [112,70,32],[24,86,-54],[42,68,34],[66,84,59],[16,60,-24],
    [34,82,-68],[40,54,-25],[30,92,63],[76,100,-72],[38,70,28],[12,80,40],[44,56,-24]]},
  {name:'Azure Coast',region:'Mediterranean',surface:'Tarmac',light:'Midday', level:'Medium',width:9.6,mu:1.26,
   gold:69,seed:170,rise:1.18,end:112,route:[
    [130,72,-46],[26,92,79],[66,70,-41],[34,58,31],[44,98,-94],[20,114,117],
    [42,64,-46],[20,50,21],[64,80,-56],[22,58,40],[78,84,57],[30,96,-86],[36,68,31],[30,62,-20]]},
  {name:'Red Canyon',region:'Desert highlands', surface:'Dirt',light:'Afternoon',level:'Medium',width:11.3,mu:0.97,
   gold:79,seed:351,rise:1.45,end:130,route:[
    [140,92,66],[62,82,-34],[44,92,-95],[20,66,24],[44,110,85],[84,60,-32],[28,60,32],
    [40,102,-96],[20,62,28],[48,72,62],[74,84,-65],[42,74,-32],[12,68,50],[28,64,23]]},
  {name:'Frost Pass',region:'Alpine foothills',surface:'Snow',light:'Twilight', level:'Hard',width:10.2,mu:0.76,
   gold:91,seed:934,rise:1.38,end:116,route:[
    [92,62,-34],[12,62,52],[34,76,47],[12,88,-89],[22,76,-35],[40,100,112],[48,98,-88],
    [28,90,-46],[36,98,109],[14,56,-24],[48,84,-40],[30,64,44],[32,102,-85],[30,78,71],[18,74,22]]}
]
for (const [id, stage] of stages.entries()) {
  stage.id = id
  stage.length = stage.route.reduce((sum,[a,b])=>sum+a+b,stage.end)
}
export function timeText(seconds, full = true) {
  if (!Number.isFinite(seconds) || seconds == null) return '–:––.––'
  const t = Math.max(0,Math.round(seconds*100))
  return Math.floor(t/6000) + ':' + String(Math.floor(t/100)%60).padStart(2,'0') + (full ? '.'+String(t%100).padStart(2,'0') : '')
}
export const km = s => (s/1000).toFixed(2) + ' km'
export const clamp = (x,min,max)=>Math.max(min,Math.min(max,x))
export function random(seed) {
  return () => {
    seed = (Math.imul(1664525,seed) + 1013904223) >>> 0
    return seed/4294967296
  }
}
