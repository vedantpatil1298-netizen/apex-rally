import * as T from '../vendor/three.js'
import {Batch,disposeTree} from './carGeometry.js'
const steel=0xafb9c6,black=0x242933,dark=0x495365,white=0xe8ecf1
const cache=new Map()
export function model(i,n,stand=false,mounted=false){
  const b=new Batch(),accent=[dark,0xffb51c,0x218cff,0xe82b33,0x21aa77,0x9128de][n%6]
  const box=(x,y,z,w,h,d,c)=>b.box([x,y,z],[w,h,d],c)
  const tube=(a,end,r,c,r2=r)=>b.tube(a,end,r,c,24,r2)
  const disc=(z,r,d,c)=>tube([0,0,z],[0,0,z+d],r,c)
  const ring=(r,z,count,fn)=>{for(let j=0;j<count;j++){const a=j*2*Math.PI/count;fn(r*Math.sin(a),r*Math.cos(a),z,j)}}
  if(i===0){
    const w=n>=4?1.04+.14*(n%4):1.37
    box(0,-.08,0,w,1,.92,dark)
    box(0,-.48,0,w+.08,.16,1,steel)
    box(0,.41,0,w+.12,.26,1,white)
    box(0,.6,0,w,.19,.9,accent)
    for(let j=0;j<4;j++){
      const x=(j-1.5)*.28
      tube([x,.36,.46],[x,.28,.73],.093,steel)
      tube([x,.28,.73],[x*.22,-.47,.73],.089,steel)
      box(x,.71,0,.12,.05,.66,black)
    }
    tube([-.5,.78,-.2],[.62,.78,-.2],.12,white)
    tube([.6,.78,-.2],[1,.78,-.2],.13,accent,.245)
    tube([-.26,-.49,.73],[.26,-.49,.73],.149,dark)
    for(const r of [.34,.23,.12])tube([-w/2,0,0],[-w/2-.23+r*.3,0,0],r,r===.23?steel:black)
  }else if(i===1){
    disc(-.62,.63,.41,dark);disc(-.21,.33,.35,accent)
    disc(.09,.72,.36,steel);disc(.45,.47,.14,white);disc(.59,.36,.02,black)
    ring(.28,.62,12,(x,y,z)=>tube([x,y,z],[0,0,.66],.04,steel))
    disc(.62,.105,.09,accent)
    tube([-.54,.29,.25],[-.92,.78,.25],.2,steel)
    tube([-.92,.78,.25],[-1,.86,.25],.24,accent)
  }else if(i===2||i===3){
    const axis=(a,z,r,c,r2=r)=>tube([a,0,0],[z,0,0],r,c,r2)
    axis(-1,1,.16,steel)
    axis(-.68,.62,i===2?.38:.61,i===2?steel:dark,i===2?.38:.32)
    for(let j=0;j<(i===2?2:7);j++)axis(-.56+j*(i===2?.99:.16),-.49+j*(i===2?.99:.16),i===2?.396:.61-.036*j,accent)
    axis(-1.08,-.72,i===2?.235:.65,steel)
    axis(-1.1,-1.08,i===2?.195:.57,black)
    if(i===3)box(.29,.43,0,.51,.22,.43,white)
  }else if(i===4){
    for(const x of mounted?[0]:[-.44,.44]){
      tube([x,-.91,0],[x,.89,0],.116,steel)
      tube([x,-.9,0],[x,-.13,0],.204,dark)
      for(const y of [-.15,.8])tube([x,y,0],[x,y+.09,0],.334,steel)
      const pt=j=>[x+.27*Math.sin(j*.51),-.09+j*.012,.27*Math.cos(j*.51)]
      for(let j=0;j<72;j++)b.bar(pt(j),pt(j+1),.069,accent)
    }
  }else if(i===5||i===6){
    disc(-.35,.84,.7,i===5?black:steel)
    if(i===5){
      ring(.84,0,42,(x,y,z,j)=>b.box([x,y,z],[.092,.044,.68],dark,[0,0,-j*2*Math.PI/42]))
      disc(.35,.64,.01,accent);disc(.36,.606,.01,black);disc(.37,.437,.01,0x10131a)
    }else{
      disc(.35,.4,.11,dark);disc(.46,.18,.08,steel)
      ring(.68,.36,22,(x,y,z)=>tube([x,y,z],[x,y,z+.02],.039,black))
      box(.65,.04,.38,.42,.96,.32,accent)
    }
  }else if(i===7){
    tube([-1,0,0],[1,0,0],.14,dark)
    for(const x of [-.9,.9])tube([x-.1,0,0],[x+.1,0,0],.32,steel)
    disc(-.36,.53,.78,accent);disc(.42,.37,.07,dark)
    ring(.44,.43,10,(x,y,z)=>tube([x,y,z],[x,y,z+.05],.044,steel))
  }else{
    box(0,-.64,0,1.98,.12,.84,steel)
    box(0,.09,0,1.78,1.36,.12,n===3?black:steel)
    for(let j=0;j<7;j++)box(0,.34-j*.084,.08,1.18,.044,.04,dark)
    for(const x of [-.72,.72])box(x,-.47,.15,.14,.14,.25,accent)
  }
  if(stand){
    if(i<3){
      box(-.8,-1,0,.12,1.96,.14,0xe9400d)
      box(-.42,-.16,0,.89,.12,.14,0xf95b10)
      box(-.8,-1.56,0,.17,.14,1.54,0xe9400d)
      for(const z of [-.69,.69])box(-.06,-1.56,z,1.72,.14,.14,0xff621c)
    }else{
      box(0,-.82,0,.47,.36,.52,dark)
      if(i===7)box(0,-.6,0,.72,.16,.52,steel)
      tube([0,-1.09,0],[0,-.99,0],1.36,black)
      tube([0,-1.12,0],[0,-1.09,0],1.36,0xffbe12)
      box(0,-1.23,0,3.4,.18,2.9,dark)
      box(0,-2.18,0,3.22,1.8,2.65,0xa3151d)
      for(const y of [-1.5,-1.87])box(0,y,1.34,2.82,.06,.07,steel)
    }
  }
  return b
}
export function photos(g,i,count){
  const images=[]
  const r=g.renderer
  if(!cache.has(i+'-0')){
    r.setSize(440,352,false);r.setClearColor(0,0)
    try{
      for(let n=0;n<count;n++)renderPhoto(g,i,n)
    }finally{g.resize();r.setClearColor(0x0c1320,1)}
  }
  for(let n=0;n<count;n++)images.push(cache.get(i+'-'+n))
  return images
}
function renderPhoto(g,i,n){
  const key=i+'-'+n
  const b=model(i,n)
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1.46,1.46,1.17,-1.17,.1,24)
  cam.position.set(-3,2,5);cam.lookAt(0,0,0)
  const light=new T.DirectionalLight(0xfff4de,2.5)
  light.position.set(-3,6,4)
  scene.add(light,new T.HemisphereLight(0xffffff,0xc2c8dd,1.9))
  b.attach(scene,new T.MeshPhongMaterial({vertexColors:true}),false,false)
  const r=g.renderer
  r.render(scene,cam)
  const url=g.canvas.toDataURL('image/webp',.92)
  disposeTree(scene);cache.set(key,url)

}
