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
   blurb:'A five-cylinder turbo and a short wheelbase make the Strada quick and lively. Brake early to make the most of its power.'},
  {name:'Nomad 4X', color:'#ff6a14', stripe:'#122749', number:81, group:'A', score:807,
   type:'Rally pickup', drive:'AWD', power:390, torque:526, mass:1645, gears:6, top:189,
   accel:7.1, grip:1.115, balance:1.18, wheelbase:2.86,
   blurb:'A long wheelbase and grippy tyres keep this V6 pickup steady on loose ground. Turn in early and let the torque pull you out.'},
  {name:'Pulse R', color:'#00c9ad', stripe:'#ff3165', number:12, group:'B', score:723,
   type:'Sprint hatch', drive:'FWD', power:248, torque:314, mass:909, gears:5, top:185,
   accel:7.87, grip:1.06, balance:1.07, wheelbase:2.16,
   blurb:'A tiny turbo triple powers the lightest car in the garage. Lift briefly to pivot through a hairpin, then feed in the throttle.'},
  {name:'Dusk V8', color:'#7532cb', stripe:'#ffcb51', number:63, group:'A', score:861,
   type:'Muscle fastback', drive:'RWD', power:449, torque:573, mass:1418, gears:6, top:230,
   accel:8.29, grip:1.035, balance:.91, wheelbase:2.7,
   blurb:'A big V8 and rear-wheel drive let you steer with the throttle. Use gentle inputs to carry a slide through sweeping bends.'},
  {name:'Arrow S', color:'#b0f019', stripe:'#132341', number:99, group:'S', score:958,
   type:'Rally prototype', drive:'AWD', power:456, torque:492, mass:1085, gears:7, top:218,
   accel:9.47, grip:1.105, balance:1.1, wheelbase:2.50,
   blurb:'A low body, seven close gears and a turbo four make this prototype quick out of slow corners. Brake in a straight line and aim for the apex.'},
  {name:'Eclipse X', color:'#151124', stripe:'#ffc652', number:1, group:'S', score:999,
   type:'V10 hypercar', drive:'AWD', power:850, torque:940, mass:1190, gears:8, top:310,
   accel:13.2, grip:1.28, balance:1.22, wheelbase:2.724,
   blurb:'The twin-turbo V10 puts its power through all four wheels. Use the extra grip to turn in, then open up all eight gears on the straight.'}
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
    [28,90,-46],[36,98,109],[14,56,-24],[48,84,-40],[30,64,44],[32,102,-85],[30,78,71],[18,74,22]]},
  {name:'Amber Vale',region:'Harvest valley',surface:'Gravel',light:'Morning',level:'Easy',width:11.8,mu:1.08,
   gold:56,seed:618,rise:.82,end:148,route:[
    [154,94,-42],[28,76,30],[22,94,52],[114,100,-70],[24,54,18],
    [56,88,48],[16,72,-36],[20,92,-52],[98,80,32],[12,68,24]]},
  {name:'Neon Port',region:'Container docks',surface:'Tarmac',light:'Night',level:'Medium',width:11,mu:1.19,
   gold:83,seed:744,rise:.14,end:161,route:[
    [176,90,90],[92,84,-90],[134,88,-90],[94,92,90],[21,56,35],[14,64,-35],
    [114,144,152],[80,76,-58],[20,92,-94],[52,54,-40],[14,54,40],[92,96,88]]},
  {name:'Basalt Run',region:'Volcanic highlands',surface:'Dirt',light:'Overcast',level:'Hard',width:10.4,mu:.93,
   gold:104,seed:917,rise:1.62,end:104,route:[
    [105,72,52],[16,68,-78],[46,115,130],[44,92,-94],[16,54,-36],[66,64,48],
    [14,66,-64],[19,74,80],[44,130,-148],[57,58,36],[12,80,78],[28,71,-63],
    [18,60,51],[66,108,-115],[16,76,68],[18,52,26],[24,100,-84],[28,62,46]]}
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
