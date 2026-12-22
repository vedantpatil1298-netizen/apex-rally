import {dirtGlass} from './hazards.js'
import {createPassenger} from './passenger.js'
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
  // The steering column is left of the bonnet centreline.
  const face=(points,c)=>dash.face(points.map(p=>onPlane(...p)),c,3)
  face([[-.49,-.157,1.45],[.91,-.157,1.45],[1.51,-.31,.91],[-.66,-.31,.91]],paint)
  face([[.16,-.06,1.41],[.58,-.06,1.41],[.68,-.21,.94],[-.035,-.21,.94]],paint)
  bar(-.49,-.22,.23,-.22,.83,.014,black)
  bar(.38,-.22,1.08,-.22,.83,.014,black)
  face([[-.66,-.205,.81],[3,-.205,.81],[3,-.38,.62],[-.91,-.38,.62]],0x41424a)
  face([[-.91,-.38,.62],[3,-.38,.62],[3,-1.6,.58],[-2.65,-1.6,.58]],0x272933)
  face([[-.66,-.205,.82],[-.86,-.33,.64],[-2.6,-1.43,.45],[-2.6,-1,.52]],0x131620)
  bar(-.66,-.226,-2.1,-.91,.56,.03,alloy)
  bar(-.7,-.32,-1.58,-1.12,.51,.053,paint)
  bar(-.82,-.56,-1.12,-.79,.481,.044,black)
  dash.tube(onPlane(-.75,-.18,.92),onPlane(-.89,-.13,.95),.019,paint)
  dash.tube(onPlane(-.89,-.13,.96),onPlane(-.89,-.13,.935),.095,paint,14)
  dash.tube(onPlane(-.89,-.13,.933),onPlane(-.89,-.13,.93),.078,0x86adbd,14)
  // Instrument binnacle, toggle bank, vents and sequential lever.

  box(.656,-.671,.567,.355,.58,.014,alloy)
  box(.656,-.665,.551,.325,.54,.01,gunmetal)
  for(const x of [.578,.734]){
    for(const [d,r,c] of [[.54,.07,alloy],[.531,.058,black]])
      dash.tube(onPlane(x,-.49,d),onPlane(x,-.49,d-.006),r*d,c,18)
    for(let i=-2;i<=2;i++)bar(x-.046,-.49+i*.016,x+.046,-.49+i*.016,.52,.008,alloy)
  }
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){
    const x=.537+i*.078,y=-.65-j*.082
    box(x,y,.536,.06,.065,.005,black)
    dash.tube(onPlane(x,y,.528),onPlane(x,y+.014,.512),.009,[0xff4933,alloy,0xffb31f][(i+j)%3],8)
  }
  bar(.68,-1.14,.646,-.67,.465,.044,alloy)
  bar(.646,-.75,.64,-.53,.459,.075,black)
  bar(.64,-.54,.64,-.51,.458,.076,paint)
  dash.attach(root,cabinMaterial(),false,false)

  // A-pillar spacing follows the viewport, independent of the dash width.
  const cage=new Batch()
  for(const side of sides){
    if(side===1)continue
    const foot=onPlane(side*1.12,-.65,.687), top=onPlane(side*.51,1.17,.318)
    cage.bar(foot,top,.055,rubber,.066)
    cage.tube(onPlane(side*1.066,-.63,.617),onPlane(side*.51,.968,.276),.019,paint,8)
    cage.bar(onPlane(side*1.037,-.63,.586),onPlane(side*.5,.968,.262),.007,gunmetal)
  }
  cage.bar([.95,-.21,-.72],[.87,.43,-.49],.06,paint)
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
  pivot.position.set(...onPlane(0,-.947,.388))
  pivot.rotation.x=-.102
  pivot.scale.setScalar(.55)
  root.add(pivot)
  const rim=batch.attach(pivot,cabinMaterial(),false,false)
  const gloves=[]
  // Keep the elbows down even when the wrists cross the top of the rim.
  for(const side of sides){
    const batch=new Batch()
    const hand=[side*.299,.024,.018]
    batch.box(hand,[.094,.133,.088],0xb01221,[0,0,-side*.28])
    for(let i=0;i<4;i++){
      const y=.068-i*.029
      batch.tube([side*.315,y,.066],[side*.25,y-.015,.05],.016,0xee2523,8)
    }
    batch.tube([side*.315,.004,.072],[side*.264,.086,.066],.022,0x940d19,9)
    batch.tube([side*.31,.007,.036],[side*.402,-.12,.061],.061,0xe02125,10,.098)
    batch.tube([side*.369,-.075,.056],[side*.397,-.115,.06],.095,black,10,.106)
    batch.tube([side*.399,-.119,.06],[side*.65,-.56,.1],.096,0x222c46,12,.144)
    batch.bar([side*.327,.01,.095],[side*.37,-.046,.13],.019,0xeeeeee)
    const glove=batch.attach(pivot,rim.material,false,false)
    glove.geometry.translate(-hand[0],-hand[1],-hand[2])
    gloves.push({glove,side})
  }
  let reach=0
  return (state,dt)=>{
    const lock=.515/(1+state.speed*state.speed*.0085)+.047
    const angle=-clamp(state.steer/lock*1.52,-1.92,1.92)
    rim.rotation.z=angle
    const lever=Math.max(state.handPressure,state.shift>0?1:0)
    reach+=(lever-reach)*(1-Math.exp(-dt*(lever>reach?23:10)))
    for(const {glove,side} of gloves){
      const lift=side>0?reach:0
      const x=side*.299*Math.cos(angle)-.024*Math.sin(angle)
      const y=side*.299*Math.sin(angle)+.024*Math.cos(angle)
      glove.position.set(x+(.49-x)*lift,y+(.23-y)*lift,.018+.034*lift)
      glove.rotation.z=angle*.26*(1-lift)+lift*.28
    }
  }
}

function instruments(root) {
  const surround=new Batch()
  surround.box(onPlane(0,-.35,.615),[.59,.323,.022],gunmetal)
  surround.box(onPlane(0,-.35,.604),[.56,.296,.012],black)
  surround.attach(root,cabinMaterial(),false,false)
  const map=canvasMap(768,384,()=>{})
  map.generateMipmaps=false
  map.minFilter=T.LinearFilter
  const ctx=map.image.getContext('2d')
  const panel=new T.Mesh(new T.PlaneGeometry(.9*.585,.45*.585),new T.MeshBasicMaterial({map,fog:false}))
  panel.position.set(...onPlane(0,-.35,.585))
  root.add(panel)
  const face=document.createElement('canvas')
  face.width=768;face.height=384
  const g=face.getContext('2d')
  g.fillStyle='#080a0e';g.fillRect(0,0,768,384)
  g.textAlign='center';g.textBaseline='middle'
  const dials=[[139,211,120,240,40,'KM/H'],[386,182,144,8,1,'RPM × 1000'],[637,211,106,4,1,'BOOST']]
  for(const [x,y,r,max,step,unit] of dials){
    for(const [radius,color] of [[r,'#343844'],[r-7,'#b7bcc0'],[r-13,'#0c1016']]){
      g.fillStyle=color;g.beginPath();g.arc(x,y,radius,0,tau);g.fill()
    }
    for(let i=0;i<=max/step*5;i++){
      const t=i/(max/step*5),a=(.77+t*1.46)*Math.PI
      const dx=Math.cos(a),dy=Math.sin(a)
      g.strokeStyle=t>.84?'#ff492c':'#f5f2db';g.lineWidth=i%5?2:5
      g.beginPath();g.moveTo(x+dx*(r-17),y+dy*(r-17))
      g.lineTo(x+dx*(r-(i%5?24:33)),y+dy*(r-(i%5?24:33)));g.stroke()
      if(i%5===0){
        g.fillStyle='#fff9e9';g.font='bold '+Math.round(.196*r)+'px Arial'
        g.fillText(i*step/5,x+dx*(r-51),y+dy*(r-51))
      }
    }
    g.font='bold 14px Arial';g.fillStyle='#cccfd3';g.fillText(unit,x,y+r*.45)
  }
  let last=''
  return state=>{
    const speed=Math.round(Math.abs(state.speed)*3.6),rpm=Math.round(state.rpm/80)
    const boost=Math.round((state.throttle||0)*20)
    const key=[speed,rpm,boost,state.gear].join()
    if(key===last)return
    last=key
    ctx.drawImage(face,0,0)
    for(let i=0;i<3;i++){
      const [x,y,r]=dials[i],v=[speed/240,rpm/100,boost/20][i]
      const angle=(.77+1.46*clamp(v,0,1))*Math.PI
      ctx.strokeStyle='#ff3927';ctx.lineWidth=6
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(angle)*(r-27),y+Math.sin(angle)*(r-27));ctx.stroke()
      ctx.fillStyle='#c4c5c8';ctx.beginPath();ctx.arc(x,y,12,0,tau);ctx.fill()
    }
    ctx.textAlign='center';ctx.font='bold 28px monospace';ctx.fillStyle='#ffcd64'
    ctx.fillText(speed,139,301)
    ctx.fillText(state.gear<0?'R':state.gear,386,280)
    for(let i=0;i<7;i++){
      ctx.beginPath();ctx.arc(264+i*40,16,11,0,tau)
      ctx.fillStyle=rpm>40+i*8?(i<4?'#65fd95':i<6?'#ffdc45':'#ff4428'):'#24313a'
      ctx.fill()
    }
    map.needsUpdate=true
  }
}

// A severe blow leaves a small fracture away from the driver's sightline.
function windshield(root){
  const vertices=[]
  for(let i=0;i<8;i++){
    const angle=i*tau/8+.17*Math.sin(i*17)
    const dx=Math.cos(angle),dy=Math.sin(angle)
    const path=(r,bend)=>onPlane(.49+r*dx-dy*bend,.38+r*dy+dx*bend,.85)
    const a=path(.022,0),b=path(.084,.018),c=path(.13,0)
    vertices.push(...a,...b,...b,...c,...c,...path(.16+.12*Math.sin(i*13)**2,.024))
    if(i%2)vertices.push(...b,...path(.12,.069))
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  const glass=new T.LineSegments(geometry,new T.LineBasicMaterial({color:0xe2efff,transparent:true,opacity:.49,depthWrite:false,fog:false}))
  glass.visible=false
  root.add(glass)
  return glass
}

export function createCockpit(camera,carId,paintId,track) {
  const root=new T.Group(),driver=new T.Group()
  root.add(driver)
  const spec=cars[carId]
  const paint=paints[paintId]?.color||spec.color
  const accent=new T.Color(spec.stripe)
  const cage=buildCabin(root,paint,accent)
  const wheel=steeringWheel(driver,accent)
  const updateInstruments=instruments(driver)
  createPassenger(root)
  const splash=dirtGlass(root,track.cfg.id)
  const walls=new Batch()
  for(const x of [-.54,1.24]){
    walls.box([x,-.55,0],[.045,.72,1.6],rubber)
    walls.box([x,-.231,0],[.055,.04,1.55],paint)
    walls.box([x,.05,.32],[.063,.72,.073],paint)
  }
  walls.box([.34,.44,.12],[1.81,.04,1.18],gunmetal)
  walls.box([.34,-.83,0],[1.81,.04,1.45],rubber)
  walls.attach(root,cabinMaterial(),false,false)
  const glass=windshield(root)
  const mount=new T.Group()
  mount.add(root);camera.add(mount)
  function update(state,dt,look,turn){
    mount.quaternion.copy(turn).invert()
    // Head motion relative to the chassis, in projected screen coordinates.
    // Shear by depth so the dash and navigator move as one cabin.
    root.matrixAutoUpdate=false
    const scale=Math.tan(camera.fov*Math.PI/360)
    const nod=state.bodyPitch*.86+state.heave*.55-state.landing*.019
    const lean=clamp(state.bodyRoll*.92,-.082,.082)
    const c=Math.cos(lean)*scale,s=Math.sin(lean)*scale
    root.matrix.set(c,-s,look*scale,0,s,c,-nod*scale,0,0,0,1,0,0,0,0,1)
    root.matrixWorldNeedsUpdate=true
    cage.scale.x=Math.max(1.32,camera.aspect*.79)
    const fit=clamp(camera.aspect/1.32,.52,1)
    driver.scale.set(.82*fit,.82*fit,1)
    driver.position.y=-(1-fit)*.29
    if(state.resetWait||state.wreck)glass.visible=false
    else if(state.impact>.72 && state.impactSpeed>=70)glass.visible=true
    glass.position.x=(Math.min(1,camera.aspect/1.48)-1)*.49*.85
    wheel(state,dt)
    updateInstruments(state)
    splash(state)
  }
  return {root,update,dispose:()=>disposeTree(mount)}
}
