import * as T from '../vendor/three.js'
import {cars, paints, clamp} from './data.js'
import {Batch, canvasMap, disposeTree, sides, tau} from './carGeometry.js'

const rubber=0x121520, gunmetal=0x343b49, black=0x090d14, alloy=0x9198ab
const cabinMaterial=()=>new T.MeshLambertMaterial({
  vertexColors:true, emissive:0x0b0c13, fog:false
})

// Place trim in the driver's sightline whilst preserving real depth for the
// steering column, dashboard and windscreen. X and Y use half-screen heights.
const onPlane=(x,y,depth)=>[x*depth,y*depth,-depth]

function buildCabin(root,paint,accent) {
  const dash=new Batch()
  const box=(x,y,z,w,h,d,color)=>dash.box(onPlane(x,y,z),[w*z,h*z,d],color)
  const bar=(x1,y1,x2,y2,z,w,color)=>dash.bar(onPlane(x1,y1,z),onPlane(x2,y2,z),w*z,color)
  // The bonnet, its two raised shoulders, and the lip below the glass.
  for(const side of sides){
    const pt=(x,y,d)=>onPlane(side*x,y,d)
    dash.face([pt(0,-.374,1.54),pt(.78,-.366,1.54),pt(1.56,-.506,.91),pt(0,-.504,.91)],paint,2)
    dash.face([pt(.64,-.357,1.54),pt(.79,-.335,1.54),pt(1.21,-.47,.92),pt(.92,-.46,.92)],paint,2)
    bar(side*.675,-.368,side*.998,-.48,.896,.008,accent)
    // Twin wiper blades and the angled linkage at the bottom of the glass.
    bar(side*.041,-.388,side*.876,-.421,.852,.009,black)
    bar(side*.701,-.444,side*.419,-.404,.849,.012,gunmetal)
    dash.face([pt(.31,-.423,.78),pt(3.12,-.467,.78),pt(3.12,-.587,.59),pt(.36,-.555,.59)],gunmetal,2)
    dash.face([pt(.31,-.553,.59),pt(3.12,-.587,.59),pt(3.12,-1.56,.53),pt(.26,-1.56,.53)],rubber,3)
    bar(side*.456,-.495,side*1.173,-.508,.561,.026,black)
    bar(side*.455,-.491,side*1.169,-.504,.551,.006,gunmetal)
    bar(side*.388,-.562,side*2.86,-.606,.566,.012,accent)
    // Slotted ventilation grilles with a silver tab.
    box(side*.655,-.723,.54,.455,.213,.015,black)
    for(let k=0;k<5;k++)box(side*.655,-.646-.037*k,.521,.417,.014,.01,gunmetal)
    box(side*.685,-.713,.503,.078,.031,.009,alloy)
    box(side*1.146,-.753,.521,.477,.232,.015,gunmetal)
    box(side*1.146,-.742,.511,.449,.208,.013,black)
    for(let i=0;i<5;i++){
      const x=side*(.98+.084*i)
      box(x,-.684,.504,.054,.013,.005,[accent,0xea4830,alloy][i%3])
      box(x,-.754,.498,.046,.075,.012,i===1?0xe3481f:gunmetal)
      box(x,-.734,.488,.029,.018,.007,alloy)
    }
    // The dash hood slopes down over the removable instrument unit.
    dash.face([pt(.276,-.329,.69),pt(.35,-.352,.691),pt(.433,-.556,.658),pt(.348,-.645,.644)],gunmetal,3)
  }
  box(0,-.85,.69,.742,1.031,.027,rubber)
  box(0,-.355,.633,.702,.039,.026,gunmetal)
  box(0,-.47,.623,.672,.225,.019,black)
  for(const x of [-.319,.319])for(const y of [-.386,-.556])
    dash.tube(onPlane(x,y,.603),onPlane(x,y,.597),.0045,alloy,6)
  dash.attach(root,cabinMaterial(),false,false)

  // A-pillar spacing follows the viewport, independent of the dash width.
  const cage=new Batch()
  for(const side of sides){
    const foot=onPlane(side*1.08,-.558,.687), top=onPlane(side*.794,1.17,.318)
    cage.bar(foot,top,.086,rubber,.105)
    cage.tube(onPlane(side*1.026,-.501,.617),onPlane(side*.755,.968,.276),.019,paint,8)
    cage.bar(onPlane(side*.997,-.49,.586),onPlane(side*.722,.968,.262),.007,gunmetal)
  }
  cage.box([0,.322,-.296],[.93,.083,.031],black)
  cage.tube([-.283,.261,-.272],[.283,.261,-.272],.014,paint,8)
  return cage.attach(root,cabinMaterial(),false,false)
}

function steeringWheel(root,accent) {
  const batch=new Batch()
  // A rounded suede grip, a centre mark and stitched inner rim. The vertices
  // live in wheel space so the entire assembly moves about a single pivot.
  const ring=(a,b)=>[
    (.301+.037*Math.cos(b))*Math.sin(a),
    (.301+.037*Math.cos(b))*Math.cos(a),
    .04*Math.sin(b)
  ]
  for(let i=0;i<56;i++){
    const a=tau*i/56, next=tau*(i+1)/56
    for(let j=0;j<8;j++){
      const b=tau*j/8, end=tau*(j+1)/8
      const color=i===0||i===55?0xffbc22:(j===1?0x2b303b:rubber)
      batch.face([ring(a,b),ring(next,b),ring(next,end),ring(a,end)],color,
        [Math.sin(a)*Math.cos(b),Math.cos(a)*Math.cos(b),Math.sin(b)])
    }
    if(i%2===0)batch.bar(ring(a,2.63),ring(next,2.63),.003,accent)
  }
  for(const s of sides) {
    batch.bar([0,0,0],[s*.267,.046,0],.034,gunmetal,.082)
    batch.bar([s*.037,-.027,0],[s*.128,-.264,0],.039,gunmetal,.052)
    batch.box([s*.229,.041,.016],[.106,.13,.051],black,[0,0,s*.147])
    batch.box([s*.226,.081,.047],[.063,.02,.015],accent)
    for(const y of [.038,-.002]){
      batch.tube([s*.218,y,.035],[s*.218,y,.055],.014,y>0?alloy:0xef432c,8)
    }
    for(const x of [.108,.157])batch.tube([s*x,.017,.016],[s*x,.017,.02],.014,black,8)
  }
  batch.tube([0,0,-.045],[0,0,.022],.094,alloy,16)
  batch.tube([0,0,.024],[0,0,.044],.085,black,16)
  for(let i=0;i<6;i++){
    const x=.068*Math.cos(i*tau/6), y=.068*Math.sin(i*tau/6)
    batch.tube([x,y,.043],[x,y,.051],.006,alloy,6)
  }
  for(const s of sides)batch.bar([s*.039,.022,.048],[0,-.026,.048],.014,accent,.014)
  const pivot=new T.Group()
  pivot.position.set(...onPlane(0,-.912,.446))
  pivot.rotation.x=-.102
  pivot.scale.setScalar(.446)
  root.add(pivot)
  return batch.attach(pivot,cabinMaterial(),false,false)
}

function instruments(root) {
  // One small texture for the speed readout, gear and shift lights. Only
  // upload a frame when at least one displayed value has changed.
  const map=canvasMap(384,112,()=>{})
  map.generateMipmaps=false
  map.minFilter=T.LinearFilter
  const ctx=map.image.getContext('2d')
  const panel=new T.Mesh(new T.PlaneGeometry(.601*.595,.177*.595),new T.MeshBasicMaterial({map,fog:false}))
  panel.position.set(...onPlane(0,-.47,.595))
  root.add(panel)
  let lastSpeed=-1, lastGear, lastRpm
  return state=>{
    const speed=Math.round(Math.abs(state.speed)*3.6)
    const gear=state.gear<0?'R':state.gear
    const rpm=Math.round(clamp(state.rpm/7800,0,1)*18)
    if(speed===lastSpeed && gear===lastGear && rpm===lastRpm)return
    lastSpeed=speed
    lastGear=gear
    lastRpm=rpm
    ctx.fillStyle='#090f18'
    ctx.fillRect(0,0,384,112)
    for(let i=0;i<18;i++){
      ctx.fillStyle=i>=rpm?'#283241':i<10?'#34ecb4':i<15?'#ffca42':'#ff4c48'
      ctx.fillRect(5+i*21,4,17,12)
    }
    ctx.fillStyle='#ffcb3a'
    ctx.fillRect(7,26,81,82)
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.font='900 66px Arial, sans-serif'
    ctx.fillStyle='#101727'
    ctx.fillText(gear,47,71)
    ctx.font='italic 900 92px Arial, sans-serif'
    ctx.fillStyle='#f8fcff'
    ctx.fillText(speed,193,73,170)
    ctx.fillStyle='#a9bcce'
    ctx.font='800 27px Arial, sans-serif'
    ctx.fillText('KM/H',334,76)
    map.needsUpdate=true
  }
}

export function createCockpit(camera,carId,paintId) {
  const root=new T.Group()
  const spec=cars[carId]
  const paint=paints[paintId]?.color || spec.color
  const accent=new T.Color(spec.stripe)
  if(accent.r+accent.g+accent.b<.22)accent.set(paint)
  const cage=buildCabin(root,paint,accent)
  const wheel=steeringWheel(root,accent)
  const updateInstruments=instruments(root)
  camera.add(root)
  function update(state){
    const scale=Math.tan(camera.fov*Math.PI/360)
    root.scale.set(scale,scale,1)
    cage.scale.x=camera.aspect
    wheel.rotation.z=-clamp(state.steer*5.2,-2.45,2.45)
    updateInstruments(state)
  }
  return {root,update,dispose:()=>disposeTree(root)}
}
