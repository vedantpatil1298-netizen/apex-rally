import * as T from '../vendor/three.js'
import {Batch,mesh,climates,canvasTexture,terrainTex,makeRoad} from './landscape.js'
import {random,clamp} from './data.js'
const {sin,cos,abs,max,min,PI}=Math
const color=x=>new T.Color(x)
const signs=['START','FINISH','SPLIT','APEX','500 m','200 m','100 m']
function makeSign(label){
  const banner=label==='START'||label==='FINISH'
  const aspect=banner?9.5:label==='APEX'?4:3.2
  const tex=canvasTexture(Math.round(128*aspect),128,(ctx,w,h)=>{
    const gold='#ffbf15'
    ctx.fillStyle=banner?'#11151e':gold
    ctx.fillRect(0,0,w,h)
    const checker=(x,width)=>{
      for(let i=0;i<width;i+=32)for(let y=0;y<h;y+=32){
        ctx.fillStyle=(i+y)%64===0?gold:'#181b22'
        ctx.fillRect(i+x,y,32,32)
      }
    }
    if(banner){checker(0,184);checker(w-192,192)}
    ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.fillStyle=banner?'#fff':'#11151e'
    ctx.font=(label==='APEX'?'italic ':'')+'900 86px Montserrat, sans-serif'
    if(banner){
      ctx.textAlign='left'
      ctx.font='italic 1000 67px Montserrat, sans-serif'
      ctx.fillText('VEDANT’S',205,68,255)
      ctx.fillStyle=gold;ctx.fillText('RALLY GAME',466,68,200)
      ctx.font='900 72px Montserrat, sans-serif'
      ctx.fillStyle='#fff';ctx.fillText(label,703,68,283)
      ctx.fillRect(675,30,3,68)
    }else ctx.fillText(label,w/2,h/2+4,w-24)
  })
  tex.anisotropy=4
  return new T.MeshBasicMaterial({map:tex,side:T.DoubleSide})
}

// One repeated silhouette per environment keeps each 80 m section to one
// instanced draw for its trees, towers or basalt columns.
function propGeometry(id,lod){
  const b=new Batch(),r=random(893),c=climates[id]
  const trunk=color(c.bark), base=color(c.leaf),tip=color(c.tip)
  const snow=id===3
  const ring=2*PI
  if(id===4){
    b.box(0,.15,0,.06,.56,.06,trunk)
    const crown=[[0,.31,.6],[.3,1,.81],[.69,.95,1],[.92,.64,1.19],[1,0,1.25]]
    b.stack(0,.32,0,.29,.68,.27,lod?6:9,crown,base.clone().lerp(tip,.58),.48,r)
    if(lod!==2)for(let i=0;i<4;i++){
      const a=i*PI/2+.46
      b.stack(.19*cos(a),.27+.049*i,.19*sin(a),.18,.43,.19,5,crown,
        base.clone().lerp(tip,i*.29),.54,r,a)
    }
  }else if(id===5){
    b.box(0,.4,0,.28,1.12,.27,base)
    b.box(0,.97,0,.17,.06,.18,trunk)
    const panes=tip.clone().multiplyScalar(3.4)
    for(const s of [-1,1])for(let j=0;j<11;j++){
      const y=.12+j*.077
      const x=s*.141,z=s*.136
      const end=.118-r()*.12
      b.quad([-.119,y,z],[end,y,z],[end,y+.014,z],[-.119,y+.014,z],panes,r())
      b.quad([x,y,-.117],[x,y,end],[x,y+.014,end],[x,y+.014,-.117],panes,r())
    }
  }else if(id===6){
    // Flat, fractured tops with the warm light of the lava at their base.
    b.stack(0,-.26,0,.186,1.26,.186,6,
      [[0,1,.52],[.91,1,.76],[.96,.99,.9],[1,.87,1.12],[1,0,1.4]],base,.18,r)
    for(let i=0;i<b.p.length;i+=3){
      b.c[i]+=.68*max(0,.45-b.p[i+1])
    }
  }else if(id===2){
    // Saguaro silhouettes
    for(const i of [0,-1,1]){
      const h=i===0?1:i===1?.72:.58,y=i===0?-.04:i===1?.41:.25
      const x=i*.18
      if(i!==0)b.box(x*.5,y+.04,0,.18,.1,.09,base)
      b.stack(x,y,0,.059,h-y,.059,lod?4:7,[[0,1,.6],[.92,.9,.83],[1,.5,1],[1,0,1]],base,.14,r)
    }
  }else if(id===1){
    b.box(0,.16,0,.051,.38,.051,trunk)
    b.stack(0,.13,0,.126,.87,.126,lod?5:8,[[0,.42,.55],[.2,1,.65],[.56,.9,1],[.87,.61,1.1],[1,0,1.1]],base,.32,r)
  }else{
    if(!lod)b.stack(0,-.085,0,.014,.91,.014,6,[[0,1.5,.75],[.8,.61,.83],[1,0,1]],trunk,.15,r)
    else b.box(0,.07,0,.025,.29,.025,trunk)
    const layers=lod===2?3:lod===1?4:7,n=lod===2?5:lod===1?7:14
    for(let j=0;j<layers;j++){
      const t=j/layers, y=.135+t*.76,rad=.197*(1-t*.79),h=(1-y)*(j===layers-1?1:.29+lod*.19)
      const start=r()*ring
      const points=[]
      for(let i=0;i<n;i++){
        const a=i/n*ring+start,s=rad*(.89+.33*r())*(i%2&&lod===0?.69:1)
        const height=y+(i%2?.048:.002)+(r()-.5)*.046
        points.push([s*sin(a),height,s*cos(a)])
      }
      const top=[0,y+h,0],bottom=[0,y+.07,0]
      for(let i=0;i<n;i++){
        const a=points[i],d=points[(i+1)%n]
        const tone=(.61+r()*.39)*(.83+t*.43)
        const green=base.clone().lerp(tip,snow?.026:t*.44+r()*.19)
        if(!lod){
          const mid=[(a[0]+d[0])*.286,y+h*.42,(a[2]+d[2])*.286]
          const sprig=snow?tip:green
          b.tri(a,d,mid,sprig,tone)
          b.tri(a,mid,top,sprig,tone*.9)
          b.tri(mid,d,top,sprig,tone*.77)
          b.tri(a,bottom,d,base,.51)
          // Small branch tips break up the larger silhouette.
          if(i%2===0) {
            const tx=a[0]*1.18,tz=a[2]*1.18
            b.tri([tx,y-.034,tz],[a[0]+tz*.21,y+.018,a[2]-tx*.21],mid,sprig,tone*.82)
          }
        }else b.tri(a,d,top,snow?tip:green,tone)
      }
    }
  }
  return b.geometry()
}
function groundRise(id,d,r){
  if(id===5)return 0
  const w=max(0,abs(r)-(id===1?6.45:9.35))
  const bank=sin(.054*d+2* Math.sign(r))*1.5+sin(.018*d-1.35)*1.4
  if(id===1 && r<0)return -w*1.48
  const slope=id===1?1.03:id===2?.51:id===4?.14:.33
  return w*(slope+.11*bank)+min(1,w*.26)*(sin(d*.16+.6*r)*.46+cos(r*1.09+d*.3)*.23)+.062*w*sin(.63*d-.25*r)
}
function groundPoint(t,d,r,dy=0){
  return t.point(d,r,dy+groundRise(t.cfg.id,d,r))
}

function surface(group,t,begin,end,mats){
  const id=t.cfg.id,c=climates[id],half=t.half
  const shoulder=[0,.52,1.6,2.5,3.5,5.6,8,12,17,24,32,46,65]
  const asphalt=color('#ffffff'),verge=color(c.verge),base=color(c.grass)
  const s=random(40032+begin)
  for(const side of [-1,0,1]){
    const p=[],uv=[],vc=[],ix=[]
    const n=side===0?(id===5?7:3):shoulder.length
    for(let d=begin;d<=end;d+=2){
      for(let j=0;j<n;j++){
        const i=p.length/3
        const x=side===0?half*(2*j/(n-1)-1):side*(half+shoulder[j])
        const pt=groundPoint(t,d,x)
        p.push(pt.x,pt.y,pt.z)
        let tone=side===0?asphalt:verge.clone().lerp(base,clamp((j-1)*.43,0,1))
        const ao=side===0?1:(1+.28*(s()-.5))*max(.55,1-.032*max(0,j-3))*1.14
        if(id===5 && side===0){
          // Bake the alternating lamp pools directly into the road.
          const light=(.5+.5*cos((d-10)*PI/10))*(x/half)**2
          vc.push(1+light*(x>0?7:.15),1+light*(x>0?.2:4),1+light*4)
        }else if(id===6 && side && d>=24 && d<=t.length-24){
          const glow=max(0,1-abs(shoulder[j]-4.5)/3.7)*(.74+.19*sin(d*.36))
          vc.push(tone.r*ao+glow,tone.g*ao+.046*glow,tone.b*ao)
        }else vc.push(tone.r*ao,tone.g*ao,tone.b*ao)
        if(side===0)uv.push(j/(n-1),d/21)
        else uv.push(x/8,d/8)
        if(j && d>begin){
          if(side===-1)ix.push(i-n-1,i,i-n,i-n-1,i-1,i)
          else ix.push(i-n-1,i-n,i,i-n-1,i,i-1)
        }
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(vc,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(ix);g.computeVertexNormals()
    mesh(group,g,side===0?mats.road:mats.ground,false,true)
  }
}

function house(b,p,r,snow) {
  const roof=snow?'#d6dfff':'#bb5030',wall=snow?'#644338':'#ffe1b1',glass=snow?'#ffb45c':'#354d5d'
  const {x,y,z}=p,w=5+r()*3,d=5+r()*3,h=snow?3.5:5.8
  b.box(x,y+h/2-2,z,w,h+4,d,wall)
  b.box(x+w*.23,y+h+.6,z+1,.6,2,.7,'#995f45')
  for(const k of [-1,1]){
    const off=k*(w/2+.32),v=d/2+.47
    b.quad([x+off,y+h,z-v],[x,y+h+1.65,z-v],[x,y+h+1.65,z+v],[x+off,y+h,z+v],roof)
    b.tri([x-w/2,y+h,z+k*d*.5],[x+w/2,y+h,z+k*d*.5],[x,y+h+1.65,z+k*d*.5],wall)
    for(let m=0;m<(snow?1:2);m++)for (let n=-1;n<=1;n++){
      const yy=y+1.7+2.7*m
      b.box(x+k*w*.5,yy,z+n*1.8,.15,1.4,1.05,glass)
      b.box(x+n*1.7,yy,z+k*d*.5,1.04,1.4,.15,glass)
    }
  }
}

function harvestField(b,t,start,side,rng){
  const offset=side*(t.half+3.67)
  for(let d=start;d<start+80;d+=4){
    if(abs(d-12)<16 || abs(d-t.length+8)<16)continue
    const p=groundPoint(t,d,offset),q=groundPoint(t,d+4,offset)
    b.box(p.x,p.y+.58,p.z,.19,1.48,.19,'#653c21',p.h)
    for(const h of [.49,1.13]){
      b.quad([p.x,p.y+h,p.z],[q.x,q.y+h,q.z],[q.x,q.y+h+.17,q.z],[p.x,p.y+h+.17,p.z],'#a86638')
    }
  }
  if(start<0 || start%160!==(side<0?80:0))return
  const p=t.point(start+36,side*(24+rng()*13),14+rng()*10)
  const size=6+rng()*4
  const stripe=side<0?'#12789a':'#c53832'
  const rings=[[.46,.14],[1,.58],[1.57,.97],[2.07,1],[2.44,.74],[2.64,.32],[2.67,0]]
  const point=([y,r],a)=>[p.x+size*r*cos(a),p.y+size*y,p.z+size*r*sin(a)]
  for(let i=0;i<16;i++){
    const a=i*PI/8,next=a+PI/8
    for(let j=1;j<rings.length;j++){
      const low=rings[j-1],high=rings[j]
      b.quad(point(low,a),point(high,a),point(high,next),point(low,next),i%2?stripe:'#ffecb2')
    }
    if(i%4===0)b.box(p.x+.8*cos(a),p.y+.25*size,p.z+.8*sin(a),.06,size*.46,.06,'#4c3926')
  }
  b.box(p.x,p.y,p.z,1.78,1.56,1.78,'#98632a')
}

function dockyard(b,lights,t,start,side,rng){
  const neon=side<0?'#49f8ff':'#ff499f'
  const metal='#4b5874'
  for(let d=start+10;d<start+80;d+=20){
    if(abs(d-10)<12 || abs(d-t.length)<12)continue
    const p=t.point(d,side*(t.half+2))
    const head=t.point(d,side*(t.half+.88),6)
    b.box(p.x,p.y+3,p.z,.19,6.1,.19,metal,p.h)
    b.box(head.x,head.y,head.z,2.5,.18,.48,metal,p.h)
    lights.box(head.x,head.y-.12,head.z,2.46,.12,.49,neon,p.h)
    lights.box(p.x,p.y+2.58,p.z,.205,2.92,.205,neon,p.h)
  }
  const paints=['#b4383d','#13417e','#307e81','#db8128','#8e9eaa']
  for(let d=start+8;d<start+80;d+=16){
    const p=t.point(d,side*(13+rng()*3))
    const tiers=1+Math.floor(rng()*3)
    for(let j=0;j<tiers;j++){
      const y=p.y+1.05+j*2.62
      const paint=paints[Math.floor(rng()*paints.length)]
      b.box(p.x,y,p.z,3.25,2.57,11.6,paint,p.h)
      for(let k=-5;k<=5;k++){
        const x=p.x-side*p.cos*1.64-k*p.sin
        const z=p.z-side*p.sin*1.64+k*p.cos
        b.box(x,y,z,.08,2.34,.17,paint,p.h)
      }
    }
  }
  if(start%160!==0 || abs(start+54-t.length)<20)return
  const p=t.point(start+54,side*(t.half+3.3))
  const steel='#c35326'
  b.box(p.x,p.y+5.6,p.z,.9,12.4,1.52,steel,p.h)
  lights.box(p.x,p.y+5.2,p.z,.97,6.5,1.56,neon,p.h)
  if(side>0)return
  const beam=t.point(start+54,0,10.2)
  b.box(beam.x,beam.y,beam.z,29,1.47,1.54,steel,beam.h)
  lights.box(beam.x,beam.y-.72,beam.z,29,.21,1.59,'#a7ffff',beam.h)
  const cab=t.point(start+54,6.25,8.24)
  b.box(cab.x,cab.y,cab.z,2.84,2.42,2.38,steel,cab.h)
  b.box(cab.x,cab.y+.14,cab.z,2.88,1.13,2.42,'#121733',cab.h)
  for(let i=-7;i<=7;i++){
    const q=t.point(start+54,i,10.18)
    b.box(q.x,q.y,q.z,.37,1.21,1.55,'#2d344b',q.h)
  }
}

function lavaChannel(lights,t,start,side){
  // Follow the terrain's two-metre grid so the banks meet the glow on slopes.
  let previous
  const rnd=random(48+start*100+side)
  const crust=color('#7c241a'),molten=color('#ff4406'),core=color('#ffda51')
  // Leave solid ground beneath the spectators and the timing gates.
  for(let d=max(24,start);d<=min(t.length-24,start+80);d+=2){
    const left=groundPoint(t,d,side*(t.half+3.5),.045)
    const right=groundPoint(t,d,side*(t.half+5.6),.045)
    const channel=u=>[left.x+(right.x-left.x)*u,left.y+(right.y-left.y)*u,left.z+(right.z-left.z)*u]
    const flow=d*side
    const path=.5+.10*sin(flow*.47)+.11*sin(flow*1.27)
    const width=.07+.065*cos(flow*1.11)
    const row=[channel(0),channel(.11+.08*sin(flow*1.64)),channel(path-width),
      channel(path+width),channel(.87+.12*cos(flow*1.94)),channel(1)]
    if(previous)for(let j=0;j<5;j++){
      const heat=j===2?core:j===1||j===3?molten:crust
      lights.tri(previous[j],row[j],row[j+1],heat,.36+.84*rnd())
      lights.tri(previous[j],row[j+1],previous[j+1],heat,.51+.66*rnd())
    }
    previous=row
  }
}

function lavaFall(b,lights,t,d,side,rng){
  const height=7+rng()*9
  const p=groundPoint(t,d,side*(t.half+10))
  const point=(x,y,z)=>[p.x+side*x*p.cos-z*p.sin,p.y+y,p.z+side*x*p.sin+z*p.cos]
  for(let i=-3;i<=3;i++){
    const h=height*(1.15-abs(i)*.15+.19*rng())
    const base=point(i===0?2:rng(),-4,i*2.75)
    b.stack(...base,2.18,h+4,2.34,6,[[0,1,.53],[.98,1,.92],[1,.91,1.2],[1,0,1.4]],'#423946',.06,rng,p.h)
  }
  const pool=groundPoint(t,d,side*(t.half+5.25),.1)
  const ledge=point(-.65,height,0)
  for(let j=0;j<5;j++){
    const start=-1.14+j*.48
    const tone=['#cd3411','#ff7c0f','#ffe284','#ff780e','#ec310b'][j]
    const endpoint=z=>[pool.x-z*p.sin,pool.y,pool.z+z*p.cos]
    const top=z=>[ledge[0]-z*p.sin,ledge[1],ledge[2]+z*p.cos]
    const lip=z=>point(-1.1,height*.39,z)
    lights.quad(top(start),top(start+.48),lip(start+.48),lip(start),tone)
    lights.quad(lip(start),lip(start+.48),endpoint((start+.48)*1.5),endpoint(start*1.5),tone,.81)
  }
}

function placedSign(group,materials,p,label,width,height,rot=p.h){
  const sign=mesh(group,new T.PlaneGeometry(width,height),materials.labels.get(label),false,false)
  sign.position.set(p.x,p.y,p.z);sign.rotation.y=-rot
  return sign
}
function arch(group,t,b,mats,d,finish){
  const p=t.point(d,0,5.36)
  const half=t.half+1.67
  b.box(p.x,p.y,p.z,half*2+.47,1.51,.65,'#11131a',p.h)
  const label=t.point(d-.34,0,5.36)
  placedSign(group,mats,label,finish?'FINISH':'START',half*2+.46,1.36)
  for(const side of [-1,1]){
    const a=t.point(d,side*half,0)
    b.box(a.x,a.y+2.55,a.z,.65,5.6,.66,'#171c26',p.h)
    b.box(a.x,a.y+2.36,a.z,.67,3.86,.69,'#ffb900',p.h)
    b.box(a.x,a.y+.53,a.z,1.22,1.08,1.4,'#1b1f28',p.h)
    for(let k=0;k<=2;k++)b.box(a.x,a.y+3.21+k*.24,a.z,.7,.11,.72,'#1b1f28',p.h)
    for(let j=0;j<4;j++){
      const q=t.point(d-4*j-2,side*(half+.5))
      b.box(q.x,q.y+1.55,q.z,.063,3.65,.063,'#434445')
      const pole=t.point(d-4*j-2,side*(half+.5),2.23)
      pole.x+=side*.309*cos(q.h-side*.47);pole.z+=side*.309*sin(q.h-side*.47)
      const flag=placedSign(group,mats,pole,'APEX',2.12,.56,q.h-side*.47)
      flag.rotateZ(PI/2)
    }
  }
}
function chevron(t,b,d,dir){
  const pt=t.point(d,-dir*(t.half+2.46),1.59),a=pt.h-dir*.37
  const board=(u,y,z)=>[pt.x+cos(a)*u-sin(a)*z,pt.y+y,pt.z+sin(a)*u+cos(a)*z]
  for(const u of [-.79,.79]){
    const p=board(u,-.85,0)
    b.box(...p,.075,1.76,.1,'#797b80',a)
  }
  b.box(pt.x,pt.y,pt.z,2.28,.94,.1,'#12141c',a)
  for(let j=-1;j<=1;j++){
    const v=j*.67-dir*.09
    for(const k of [-1,1])b.quad(board(v-.155,0,.062),board(v+.155,0,.062),
      board(v+.155-dir*.239,k*.38,.062),board(v-.155-dir*.239,k*.38,.062),'#ffbc0a',1.4)
  }
}
function rail(b,t,s,d,span,r,height,width,tone){
  for(let k=0;k<span;k+=4){
    const p=t.point(d+k,s*r,height),q=t.point(d+k+4,s*r,height)
    const u=width*.5
    b.quad([p.x,p.y-u,p.z],[q.x,q.y-u,q.z],[q.x,q.y+u,q.z],[p.x,p.y+u,p.z],tone)
    if(width>.22)b.box(p.x,p.y*.999-.43,p.z,.15,1.15,.15,'#717278',p.h)
    else if(!(k%8))b.box(p.x,p.y-.44,p.z,.055,1.13,.055,'#b4a79c')
  }
}
function spectatorArea(t,b,group,mats,d,side,rng){
  const pos=t.point(d,side*(t.half+4.5),-.2)
  b.box(pos.x,pos.y+2.92,pos.z,5.4,.36,5.4,'#252a33',pos.h)
  b.box(pos.x,pos.y+3.16,pos.z,4.8,.26,4.8,'#ffaa06',pos.h)
  for(const a of [-1,1])for(const bside of [-1,1]){
    const r=t.point(d+2.4*a,side*(t.half+4.5)+bside*2.4)
    b.box(r.x,r.y+1.34,r.z,.07,2.95,.07,'#c9cbd4')
  }
  for(let i=0;i<15;i++){
    const p=groundPoint(t,d-8+i*1.11,side*(t.half+2.6+rng()*1.52))
    const skin=['#f4c497','#945332','#d88858'][i%3],body=['#b82121','#0f3654','#434d2d','#fa9b09','#f8e7cb'][rng()*5|0]
    const size=.86+.16*rng()
    // Face the approaching cars. The entire crowd is part of the scenery batch.
    const face=p.h+side*(.71+(i%5)*.165)
    const c=cos(face)*size,s=sin(face)*size
    function part(x,y,z,w,h,depth,tone){
      b.box(p.x+x*c-z*s,p.y+y*size,p.z+z*c+x*s,w*size,h*size,depth*size,tone,face)
    }
    const jeans=i%2?'#213147':'#393941',hair=['#1c1719','#603526','#b98b48','#37282b'][i%4]
    const cream='#edf0e9',dark='#141820',cap=i%3?body:dark
    for(const side of [-1,1]){
      part(side*.122,.475,side*.044,.189,.84,.23,jeans)
      part(side*.122,.063,.066+side*.044,.209,.16,.35,dark)
    }
    part(0,1.2,0,.489,.691,.345,body)
    part(0,.952,0,.502,.085,.356,i%2?cream:dark)
    part(0,1.511,0,.382,.108,.38,i%3?body:cream)
    part(0,1.723,.019,.345,.36,.32,skin)
    part(0,1.802,-.085,.364,.25,.166,hair)
    if(i%3){
      part(0,1.916,0,.39,.119,.369,cap)
      part(0,1.878,.179,.365,.039,.22,cap)
      part(0,1.77,.189,.343,.074,.047,'#102235')
    }else{
      part(0,1.902,0,.382,.129,.379,hair)
      for(const s of [-1,1])part(s*.079,1.761,.183,.033,.046,.015,dark)
    }
    for(const s of [-1,1]){
      if(i%5===1){
        // Raise a camera to eye level.
        part(s*.292,1.443,.164,.156,.183,.429,body)
        part(s*.26,1.546,.363,.14,.309,.158,body)
        part(s*.224,1.666,.342,.14,.156,.147,skin)
      }else if(i%4===0 || (i%4===2&&s===side)){
        part(s*.361,1.454,0,.292,.184,.176,body)
        part(s*.463,1.638,0,.161,.473,.186,body)
        part(s*.463,1.914,.019,.144,.185,.153,skin)
      }else{
        part(s*.316,1.269,0,.157,.543,.191,body)
        part(s*.317,.938,.064,.138,.18,.161,skin)
      }
    }
    if(i%5===1){
      part(0,1.675,.337,.38,.184,.13,dark)
      part(-.04,1.675,.411,.139,.139,.161,'#34414f')
    }
  }
  rail(b,t,side,d-12,24,t.half+1.4,.9,.11,'#ff492b')
}

// The red-and-white course poles have sprung bases. Keep the posts in the
// existing scenery mesh and upload just the vertices of poles that bend.
function flexPosts(chunk,car,dt){
  const attr=chunk.positions,xyz=attr.array
  for(const post of chunk.posts){
    const {base:p,first,end}=post
    const delta=post.dist-car.dist
    const front=delta*cos(car.heading-p.h)+(post.offset-car.offset)*sin(car.heading-p.h)
    const side=(post.offset-car.offset)*cos(car.heading-p.h)-delta*sin(car.heading-p.h)
    const contact=abs(side)<1.02&&abs(front)<2.18
    if(contact){
      if(!post.rest){
        post.rest=xyz.slice(first,end)
        post.tilt=(car.speed<0?-1:1)*1.54
      }
      post.age=0
    }else if(!post.rest)continue
    else post.age+=dt
    if(post.age>.91){
      xyz.set(post.rest,first)
      post.rest=null
    }else{
      const theta=post.tilt*Math.exp(-post.age*5.6)*cos(post.age*12.8)
      const c=cos(theta),s=sin(theta)
      const coord=post.rest,dx=p.sin,dz=-p.cos
      for(let j=0;j<coord.length;j+=3){
        const h=coord[j+1]-p.y
        const f=(coord[j]-p.x)*dx+(coord[j+2]-p.z)*dz
        const move=h*s+f*(c-1)
        xyz[first+j]=coord[j]+dx*move
        xyz[first+j+1]=p.y+h*c-f*s
        xyz[first+j+2]=coord[j+2]+dz*move
      }
    }
    attr.addUpdateRange(first,end-first)
    attr.needsUpdate=true
  }
}

function chunk(t,start,mats,propLODs){
  const group=new T.Group()
  const end=start+80
  surface(group,t,start,end,mats)
  const id=t.cfg.id,c=climates[id],half=t.half
  const rng=random(t.cfg.seed*341+start)
  const b=new Batch(),detail=new Batch(),props=[],posts=[]
  const lights=mats.glow?new Batch():null
  const between=(min,max)=>min+(max-min)*rng()
  const green=color(c.bush)
  const rock=color(c.rock)
  const occupied=(d)=>abs(d-8)<21||abs(d-(t.length-10))<20
  for(const s of [-1,1]){
    const sea=s===-1 && id===1
    for(let d=start;d<end;d+=10){
      const p=t.point(d,s*(half+.57),0),h=id===3?1.63:1.12
      const first=b.p.length
      b.box(p.x,p.y+h/2,p.z,.103,h,.103,'#fff8eb',p.h)
      for(let k=0;k<2;k++)b.box(p.x,p.y+h-.099-k*.37,p.z,.107,.208,.107,'#de2230',p.h)
      posts.push({base:p,first,end:b.p.length,dist:d,offset:s*(half+.57),rest:null})
    }
    if(id===1 || id===5){
      rail(b,t,s,start,80,half+1.27,.74,.43,'#b8bbc4')
      rail(b,t,s,start,80,half+1.25,.93,.09,'#ffffff')
    }else if(id===4){
      harvestField(b,t,start,s,rng)
    }else if(rng()>.61 && !occupied(start+40)){
      rail(b,t,s,start+12,56,half+2,.92,.1,'#f0552a')
    }
    if(id===5){
      dockyard(b,lights,t,start,s,rng)
      for(let d=start+9;d<end;d+=15){
        const p=t.point(d,s*between(27,39),-2)
        props.push([p.x,p.y,p.z,between(19,54),-p.h,between(.65,1.4),between(.78,1.26)])
      }
      continue
    }
    const hasFall=id===6 && start%160===(s<0?0:80) && start+43<t.length-24
    if(id===6){
      lavaChannel(lights,t,start,s)
      if(hasFall)lavaFall(b,lights,t,start+43,s,rng)
    }
    // Stones and scattered tufts of grass on the verge.
    for(let j=0;j<164;j++){
      const d=between(start,end),o=s*(half+between(-.31,sea?1.42:4.3))
      const p=groundPoint(t,d,o,-.03)
      const sz=between(.025,.118)
      if(abs(o)<half || rng()<.26 || id===3 || id===6) {
        detail.tri([p.x-sz,p.y,p.z],[p.x,p.y+sz,p.z+sz],[p.x+sz,p.y,p.z],rock,between(.36,1.22))
      }else{
        const r=sz*2.8
        for(let u=0;u<3;u++){
          const a=p.x+u*r*.51
          detail.tri([a-r*.42,p.y,p.z],[a+r*(u-1)*1.02,p.y+between(.65,1.88)*r,p.z+r*.48],[a+r*.55,p.y,p.z-r*.21],green,between(.65,1.6))
        }
      }
    }
    if(sea)continue
    for(let d=start;d<end;d+=between(3,9)){
      if(occupied(d) || (hasFall && abs(d-start-43)<5))continue
      const edge=between(half+(id===6?7.8:4.62),half+9.8)
      const sz=between(.28,min(edge-half-3.36,3.66))
      const p=groundPoint(t,d,s*edge,-sz*.72)
      b.stack(p.x,p.y,p.z,sz,sz*between(1.1,2.2),sz*between(.7,1.5),5,
        [[0,1,.8],[.65,.93,.84],[.92,.62,1],[1,0,1.19]],id===3&&rng()>.6?c.grass:rock,.48,rng,d)
    }
    for(let d=start;d<end && id!==6;d+=between(.6,2.9)){
      if(occupied(d))continue
      const p=groundPoint(t,d,s*between(half+4.74,half+11),-.78)
      const size=between(.75,1.82)
      detail.stack(p.x,p.y,p.z,size,size*1.08,size*.92,5,[[0,.85,.65],[.6,1,.85],[1,0,1.26]],green,.65,rng,d)
    }
    if(id===2){
      for(let j=0;j<6;j++){
        const d=between(start,end), o=between(18,39),size=between(5,min(16,o-9))
        const y=between(13,36)
        const p=groundPoint(t,d,s*o,-y*.45)
        const stone=color(j%2?'#cb6134':'#a94e30')
        b.stack(p.x,p.y,p.z,size,y,size,7,
          [[0,1.13,.75],[.54,1,.91],[.64,.87,1.28],[.7,.88,1],[.71,.72,1.29],[.97,.62,.96],[1,.57,1.24],[1,0,1.25]],
          stone,.32,rng,j*.55)
      }
    }
    if((id===1 || id===3&&rng()<.48) && !occupied(start+30)){
      for(let i=0;i<(id===1?3:1);i++){
        const p=groundPoint(t,start+18+i*19,s*between(14,22))
        house(b,p,rng,id===3)
      }
    }
    const count=[108,37,14,108,42,0,79][id]
    for(let j=0;j<count;j++){
      const d=between(start,end)
      const o=between(j%4===0?half+5.79:half+8.25,j%4===0?half+10:45)
      if(occupied(d) && o<14)continue
      if(hasFall && abs(d-start-43)<5 && o<16)continue
      const p=groundPoint(t,d,s*o,-.71)
      let size
      if(id===6)size=between(2.4,min(26,o*.61))
      else if(id===2)size=between(2.1,5.4)
      else if(id===1 || id===4)size=between(6,14)
      else size=between(7.2,21)*(.89+.15*sin(d*.099+s*.38))
      props.push([p.x,p.y,p.z,size,between(0,tau),between(.61,1.33),between(.81,1.29)])
    }
  }
  for(const n of t.notes) {
    for(let j=0;j<(n.grade<5?3:2);j++){
      const d=n.at+5+13*j
      if(d>=start && d<end)chevron(t,b,d,n.dir)
    }
  }
  if(start===0){
    arch(group,t,b,mats,10,false)
    if(id!==1)spectatorArea(t,b,group,mats,12,-1,rng)
    spectatorArea(t,b,group,mats,12,1,rng)
  }
  if(start<=t.length && end>t.length){
    arch(group,t,b,mats,t.length,true)
    spectatorArea(t,b,group,mats,t.length-8,1,rng)
  }
  for(const d of [t.splits[0],t.splits[1],t.length-500,t.length-200,t.length-100]){
    if(d<start||d>=end)continue
    const label=t.splits.includes(d)?'SPLIT':(t.length-d)+' m'
    const p=t.point(d,half+2.17,1.58)
    b.box(p.x,p.y-1,p.z,.068,1.78,.068,'#656367',p.h)
    placedSign(group,mats,p,label,1.84,.58)
  }
  const positions=mesh(group,b.geometry(),mats.solid).geometry.attributes.position
  if(lights?.p.length)mesh(group,lights.geometry(),mats.glow,false,false)
  const fine=detail.p.length?mesh(group,detail.geometry(),mats.solid,false,true):null
  const inst=new T.InstancedMesh(propLODs[0],mats.solid,props.length)
  const temp=new T.Object3D()
  props.sort((a,b)=>b[3]-a[3])
  props.forEach(([x,y,z,h,a,tone,width],i)=>{
    temp.position.set(x,y,z)
    temp.rotation.y=a
    temp.scale.set(h*width,h,h*width)
    temp.updateMatrix()
    inst.setMatrixAt(i,temp.matrix)
    const tint=new T.Color(tone,tone*(.9+.16*rng()),tone*(.87+.23*rng()))
    if(id===4)tint.g*=between(.31,1.76)
    inst.setColorAt(i,tint)
  })
  inst.castShadow=true;inst.receiveShadow=true
  inst.computeBoundingSphere()
  group.add(inst)
  group.traverse(o=>{o.updateMatrix();o.matrixAutoUpdate=false})
  const count=inst.count
  return {group,inst,fine,count,center:start+40,posts,positions}
}
const tau=PI*2
export function landscape(scene,t){
  const mats={
    solid:new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),
    road:new T.MeshPhongMaterial({map:makeRoad(t.cfg.id),specular:t.cfg.surface==='Tarmac'?'#38332f':'#231d15',
      shininess:15,vertexColors:t.cfg.id===5}),
    ground:new T.MeshLambertMaterial({map:terrainTex(),vertexColors:true,side:T.DoubleSide}),
    labels:new Map(signs.map(s=>[s,makeSign(s)]))
  }
  if(t.cfg.id===5 || t.cfg.id===6)mats.glow=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  const propLODs=[0,1,2].map(i=>propGeometry(t.cfg.id,i))
  const chunks=new Map()
  // A moving window keeps memory bounded even for long stages.
  function build(start){
    if(chunks.has(start))return
    const c=chunk(t,start,mats,propLODs)
    chunks.set(start,c);scene.add(c.group)
  }
  function discard(k){
    const c=chunks.get(k)
    scene.remove(c.group)
    c.group.traverse(o=>{
      if(o.isInstancedMesh)o.dispose()
      else if(o.geometry)o.geometry.dispose()
    })
    chunks.delete(k)
  }
  function update(car,level,dt){
    const dist=car.dist
    const range=[185,260,365][level]
    for(let k=max(-80,Math.floor((dist-103)/80)*80);k<=min(t.length+100,dist+range+25);k+=80)build(k)
    for(const [k,c] of chunks) {
      const delta=c.center-dist
      if(delta<-224 || delta>range+185){discard(k);continue}
      c.group.visible=delta>-88 && delta<range+44
      const d=abs(delta)
      if(d<81)flexPosts(c,car,dt)
      const lod=level===0?(d<80?1:2):d<76&&level===2?0:d<148?1:2
      c.inst.geometry=propLODs[lod]
      c.inst.count=Math.ceil(c.count*(level===0?.64:1))
      c.inst.castShadow=level>0 && d<113
      if(c.fine)c.fine.visible=level>0 && d<118
    }
  }
  return {update,dispose(){
    for(const k of chunks.keys())discard(k)
    for(const g of propLODs)g.dispose()
    mats.glow?.dispose()
    for(const m of [mats.solid,mats.road,mats.ground,...mats.labels.values()]){m.map?.dispose();m.dispose()}
  }}
}
