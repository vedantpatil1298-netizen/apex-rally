import {rainAt,sweepDuration} from './weather.js'
import * as T from '../vendor/three.js'
import {random} from './data.js'
import {canvasMap} from './carGeometry.js'

// Tessellate wet patches along the camber of the road. All patches share
// one draw call, as do the rocks and the loose chips around them.
export function hazards(scene,track){
  const rng=random(332+track.cfg.id),rock=new T.DodecahedronGeometry(1,0)
  const stones=[],water=[],colors=[]
  for(const h of track.hazards){
    if(h.rock){
      for(let j=0;j<8;j++){
        const size=j?.06+rng()*.13:.48
        const p=track.point(h.d+(j?rng()*2-1:0),h.x+(j?rng()*1.6-.8:0))
        const m=new T.Matrix4().makeRotationY(rng()*6).scale(new T.Vector3(size*1.15,size*.87,size))
        m.setPosition(p.x,p.y+size*.22,p.z)
        stones.push(m)
      }
      continue
    }
    const ring=(r,k)=>{
      const a=k*Math.PI/16
      const radius=r*(1+.072*Math.sin(5*a+h.d)+.049*Math.sin(a*9))
      const p=track.point(h.d+h.r*radius*Math.sin(a),h.x+h.w*radius*Math.cos(a),.023)
      return [p.x,p.y,p.z]
    }
    for(let i=0;i<32;i++){
      let prev=0
      for(const r of [.32,.65,.91,1,1.12]){
        const a=ring(prev,i),b=ring(r,i),c=ring(r,i+1),d=ring(prev,i+1)
        water.push(...a,...b,...c,...a,...c,...d)
        const color=new T.Color(r>1?0x493124:r===1?0x916245:0x6b4a35).multiplyScalar(.93+rng()*.14)
        for(let j=0;j<6;j++)colors.push(color.r,color.g,color.b)
        prev=r
      }
    }
  }
  const pile=new T.InstancedMesh(rock,new T.MeshStandardMaterial({flatShading:true}),stones.length)
  stones.forEach((m,i)=>{pile.setMatrixAt(i,m);pile.setColorAt(i,new T.Color(i%8?0x877971:0x675d56))})
  pile.castShadow=pile.receiveShadow=true
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(water,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  const puddles=new T.Mesh(geo,new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0xb29e8b,shininess:12}))
  puddles.receiveShadow=true
  scene.add(pile,puddles)
}

export function dirtGlass(root,id){
  const stain=document.createElement('canvas')
  stain.width=1024;stain.height=384
  {
    const c=stain.getContext('2d')
    const rand=random(7103)
    for(let i=0;i<340;i++){
      const x=50+rand()*924,y=40+rand()*335
      const r=1+Math.pow(rand(),6)*(Math.abs(x-512)<145?5:23)
      c.globalAlpha=.48+rand()*.51
      c.fillStyle=i%3?'#52321e':'#845333'
      c.beginPath()
      for(let j=0;j<15;j++){
        const angle=j*Math.PI*2/15,s=r*(.66+rand()*.62)
        c.lineTo(x+s*Math.cos(angle),y+1.25*s*Math.sin(angle))
      }
      c.closePath();c.fill()
      c.fillStyle='#bc9364';c.fillRect(x-r*.5,y-r*.6,r*.5,1)
    }
  }
  const map=canvasMap(1024,384,()=>{})
  map.generateMipmaps=false
  map.minFilter=T.LinearFilter
  const ctx=map.image.getContext('2d')
  const pane=new T.Mesh(new T.PlaneGeometry(1.62,.68),new T.MeshBasicMaterial({
    map,transparent:true,depthWrite:false,fog:false
  }))
  pane.position.set(0,.24,-.686)
  root.add(pane)
  const rand=random(122)
  const beads=Array.from({length:260},()=>[rand()*1024,rand()*380,1+rand()*3,rand()])
  function bar(x,y,endX,endY,width,color){
    ctx.strokeStyle=color;ctx.lineWidth=width
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(endX,endY);ctx.stroke()
  }
  let last=-1,dirty=false,animated=true
  return a=>{
    const rain=rainAt(id,a.time),t=(a.time-a.wipe)/sweepDuration
    const wiping=t>=0&&t<1,age=a.time-a.mud
    const moving=wiping||rain>.01||(a.mud&&age<.2)
    if(!moving&&!animated&&dirty===!!a.mud)return
    if(moving&&a.time>=last&&a.time-last<(wiping||age<.2?.023:.065))return
    last=a.time;animated=moving;dirty=!!a.mud
    ctx.clearRect(0,0,1024,384)
    if(dirty){
      ctx.globalAlpha=Math.min(1,age*24)
      ctx.drawImage(stain,0,Math.max(0,.17-age)*560)
      ctx.globalAlpha=1
    }
    const sweep=wiping?Math.sin(Math.PI*t)**2:0
    const cleared=Math.min(1,Math.max(0,t-1)*.7)
    for(const [x,start,r,seed] of beads){
      if(seed>rain*(wiping?1:cleared))continue
      const y=(start+a.time*r*4)%384
      ctx.fillStyle='#22334750'
      ctx.beginPath();ctx.ellipse(x,y,r,r*1.38,0,0,Math.PI*2);ctx.fill()
      bar(x-r*.55,y-r*.73,x+r*.38,y-r*.83,1.25,'#effaffcc')
    }
    const angle=-.05-sweep*1.61
    if(wiping&&(!dirty||a.mud<=a.wipe)){
      ctx.globalCompositeOperation='destination-out'
      for(const x of [164,565]){
        ctx.beginPath();ctx.moveTo(x,382)
        ctx.arc(x,382,405,-.04,t<.5?angle:-1.66,true)
        ctx.closePath();ctx.fill()
      }
      ctx.globalCompositeOperation='source-over'
    }
    ctx.lineCap='round'
    for(const x of [164,565]){
      const dx=Math.cos(angle),dy=Math.sin(angle)
      const line=(l,r,w,color,offset=0)=>bar(x+l*dx-dy*offset,382+l*dy+dx*offset,x+r*dx-dy*offset,382+r*dy+dx*offset,w,color)
      line(0,248,8,'#161a21')
      line(0,248,2,'#58606b',-2)
      line(62,398,11,'#0b0f15',-4)
      line(95,377,2,'#49525a',-7)
      line(224,263,14,'#20252c',-3)
    }
    map.needsUpdate=true
  }
}

// Recycle a single set of droplets for the player's two wheel plumes.
export function spray(scene){
  const drops=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshLambertMaterial({color:0x67402b}),64)
  const m=new T.Matrix4()
  drops.frustumCulled=false
  scene.add(drops)
  let source=null
  return a=>{
    const age=a.mud?a.time-a.mud:1
    drops.visible=age>=0&&age<.87
    if(!drops.visible){source=null;return}
    if(!source||age<source.age)source={x:a.x,y:a.y,z:a.z,s:Math.sin(a.heading),c:Math.cos(a.heading),v:Math.min(35,Math.abs(a.speed))}
    source.age=age
    const {x,y,z,s,c,v}=source
    for(let i=0;i<64;i++){
      const t=Math.max(0,age-(i%7)*.024)
      const across=(i%2?1:-1)*(.84+t*(2+i%5))
      const along=1.2+t*v*(.13+(i%11)*.044)
      const height=t*((2+i%8*.53)*Math.min(1,v/18)-6.5*t)
      const r=height>0?.026+(i%6)*.009:0
      m.makeScale(r,r*1.55,r).setPosition(x+c*across+s*along,y+.06+height,z+s*across-c*along)
      drops.setMatrixAt(i,m)
    }
    drops.instanceMatrix.needsUpdate=true
  }
}
