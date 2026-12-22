import * as T from '../vendor/three.js'
import {canvasTexture,mesh} from './landscape.js'
import {batteryLane,batteryAt,flightTime,wreckTime} from './battle.js'

const {sin,cos,PI}=Math
const basic=(color,extra)=>new T.MeshBasicMaterial({color,...extra})
function part(parent,geometry,material,x=0,y=0,z=0){
  const node=mesh(parent,geometry,material,false,false)
  node.position.set(x,y,z)
  return node
}

function pickup(){
  const texture=canvasTexture(192,192,ctx=>{
    const face=ctx.createLinearGradient(0,0,64,192)
    face.addColorStop(0,'#fff36a')
    face.addColorStop(.5,'#ffbf0c')
    face.addColorStop(1,'#f58100')
    ctx.fillStyle=face
    ctx.fillRect(0,0,192,192)
    ctx.lineWidth=6
    ctx.strokeStyle='#fffbaf'
    ctx.strokeRect(3,3,186,186)
    ctx.strokeStyle='#442134'
    ctx.strokeRect(12,12,168,168)
    ctx.fillStyle='#422338'
    for(const x of [24,168])for(const y of [24,168]){
      ctx.beginPath();ctx.arc(x,y,6,0,2*PI);ctx.fill()
    }
    ctx.font='900 170px sans-serif'
    ctx.textAlign='center'
    ctx.lineJoin='round'
    ctx.lineWidth=13
    ctx.strokeText('?',96,158)
    ctx.fillStyle='#fff'
    ctx.fillText('?',96,155)
  })
  const group=new T.Group()
  const box=part(group,new T.BoxGeometry(1.22,1.22,1.22),basic(0xffffff,{map:texture}))
  const halo=canvasTexture(64,64,ctx=>{
    const glow=ctx.createRadialGradient(32,32,12,32,32,32)
    glow.addColorStop(0,'#ffbb00d0')
    glow.addColorStop(1,'#ff950000')
    ctx.fillStyle=glow
    ctx.fillRect(0,0,64,64)
  })
  const light=new T.Sprite(new T.SpriteMaterial({map:halo,blending:T.AdditiveBlending,depthWrite:false}))
  light.scale.setScalar(3.7)
  group.add(light)
  const ring=part(group,new T.RingGeometry(.78,.87,24),basic(0xffce3d,{side:T.DoubleSide}))
  ring.rotation.x=-PI/2
  ring.position.y=.055
  group.userData={box,light}
  return group
}

// Two hood-mounted guns. Share a single draw call for muzzle flashes and
// staggered tracer streaks. The phase comes from the synced weapon timer.
function tracers(){
  const rounds=new T.InstancedMesh(new T.OctahedronGeometry(1),basic(0xffffff),6)
  for(let i=0;i<6;i++)rounds.setColorAt(i,new T.Color([0xfffbaf,0xff8a13,0xffdb49][i%3]))
  rounds.frustumCulled=false
  return rounds
}

function fire(traces,part,a,y){
  const phase=a.machineGun/.16
  const yaw=a.heading+(a.manual?a.aimYaw:0)
  const dx=sin(yaw),dz=-cos(yaw)
  for(let i=0;i<6;i++){
    const side=i<3?-1:1
    const x=a.x+dx*(a.manual?.32:1.85)-dz*(a.manual?.14:.72)*side
    const z=a.z+dz*(a.manual?.32:1.85)+dx*(a.manual?.14:.72)*side
    const h=a.manual?y+1.52:y+.93+1.85*a.pitch
    const f=.96-.92*((phase+(i%3)*.5+(i<3?.25:0))%1)
    if(i%3===0){
      part.position.set(x,h,z)
      part.rotation.set(a.manual?a.aimPitch:a.pitch,-yaw,phase*6,'YXZ')
      const size=.14*(1-f)**3+.022
      part.scale.set(size,size,size*2.5)
    }else{
      part.position.set(x+(a.gunX-x)*f,h+(a.gunY-h)*f,z+(a.gunZ-z)*f)
      part.lookAt(a.gunX,a.gunY,a.gunZ)
      const d=Math.hypot(a.gunX-x,a.gunY-h,a.gunZ-z)
      part.scale.set(.05,.05,Math.min(2,d*.08))
    }
    part.updateMatrix()
    traces.setMatrixAt(i,part.matrix)
  }
  traces.instanceMatrix.needsUpdate=true
}

function shield(){
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{pulse:{value:0}},
    vertexShader:`varying vec3 normalView, view;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        normalView=normalMatrix*normal;
        view=-mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`varying vec3 normalView,view;
      uniform float pulse;
      void main(){
        float edge=1.-max(dot(normalize(normalView),normalize(view)),0.);
        gl_FragColor=vec4(.10,1.,.67,.055+.84*edge*edge+pulse);
        #include <colorspace_fragment>
      }`
  })
  const bubble=new T.Mesh(new T.SphereGeometry(1,24,14),mat)
  bubble.scale.set(1.65,1.26,2.74)
  return bubble
}

function jets(){
  const plume=new T.Group()
  for(const side of [-1,1]){
    const flame=part(plume,new T.ConeGeometry(.135,1.6,7),basic(0x15caff,{transparent:true,opacity:.76,depthWrite:false}),side*.61,.36,2.64)
    flame.rotation.x=PI/2
    const core=part(plume,new T.ConeGeometry(.079,1.18,6),basic(0xf0ffff),side*.61,.36,2.44)
    core.rotation.x=PI/2
  }
  return plume
}

function mine(){
  const trap=new T.Group()
  part(trap,new T.CylinderGeometry(.36,.57,.29,8),basic(0x1b112a),0,.16)
  part(trap,new T.CylinderGeometry(.23,.26,.12,8),basic(0xff588e),0,.36)
  const rim=part(trap,new T.RingGeometry(.82,.94,24),basic(0xfc59ff,{side:T.DoubleSide}),0,.04)
  rim.rotation.x=-PI/2
  trap.userData.rim=rim
  return trap
}

function rocket(){
  const body=new T.Group()
  part(body,new T.CylinderGeometry(.125,.14,.66,8),basic(0xff583b)).rotation.x=PI/2
  part(body,new T.ConeGeometry(.13,.33,8),basic(0xffecd1),0,0,.49).rotation.x=PI/2
  part(body,new T.BoxGeometry(.61,.06,.22),basic(0x342534),0,0,-.24)
  part(body,new T.ConeGeometry(.16,2.6,8),basic(0xffc24c,{transparent:true,opacity:.76,depthWrite:false}),0,0,-1.58).rotation.x=-PI/2
  return body
}

function explosion(){
  const group=new T.Group()
  const particles=new T.InstancedMesh(new T.IcosahedronGeometry(1),basic(0xffffff),26)
  const colors=[0xffc531,0xff6126,0x443848,0xffefb1,0x241d27]
  for(let i=0;i<particles.count;i++)particles.setColorAt(i,new T.Color(colors[i%colors.length]))
  particles.frustumCulled=false
  group.add(particles)
  const ring=part(group,new T.RingGeometry(.92,1,24),basic(0xff904b,{transparent:true,side:T.DoubleSide}),0,.12)
  ring.rotation.x=-PI/2
  group.userData={particles,ring}
  return group
}

// One set per driver, reused throughout a stage, including respawns.
class DriverEffects {
  constructor(root){
    this.dome=shield()
    this.jets=jets()
    this.mine=mine()
    this.rocket=rocket()
    this.manualRocket=rocket()
    this.traces=tracers()
    this.burst=explosion()
    this.root=new T.Group()
    this.root.add(this.dome,this.jets,this.mine,this.rocket,this.manualRocket,this.traces,this.burst)
    this.road={}
    this.fragment=new T.Object3D()
    root.add(this.root)
  }
  update(track,a,visible){
    this.root.visible=true
    const time=a.time,y=a.y+(a.jumpHeight||0)
    this.traces.visible=a.machineGun>0 && !a.wreck
    if(this.traces.visible)fire(this.traces,this.fragment,a,y)
    this.dome.visible=visible && a.shield>0
    if(this.dome.visible){
      this.dome.position.set(a.x,y+.72,a.z)
      this.dome.rotation.y=-a.heading
      this.dome.material.uniforms.pulse.value=a.blocked*.4
    }
    this.jets.visible=visible && a.nitro>0
    if(this.jets.visible){
      this.jets.position.set(a.x,y,a.z)
      this.jets.rotation.set(a.pitch,-a.heading,a.roll,'YXZ')
      this.jets.scale.z=1+.05*sin(time*64)
    }
    const trap=this.mine
    trap.visible=a.mine>0
    if(trap.visible){
      const p=track.point(a.mineDist,a.mineLane,.025,this.road)
      trap.position.set(p.x,p.y,p.z)
      trap.rotation.set(p.g,-p.h,p.bank,'YXZ')
      trap.userData.rim.scale.setScalar(1.1+.21*sin(time*15))
    }
    const projectile=this.manualRocket
    projectile.visible=a.missile>0
    if(projectile.visible){
      projectile.position.set(a.mx,a.my,a.mz)
      projectile.lookAt(a.mx+a.vx,a.my+a.vy,a.mz+a.vz)
    }
    const shot=this.rocket
    shot.visible=a.incoming>0
    if(shot.visible){
      const f=Math.min(1,1-a.incoming/flightTime)
      const dist=a.launchDist+(a.dist-a.launchDist)*f
      const lane=a.launchLane+(a.offset-a.launchLane)*f
      const arc=3.4*sin(f*PI)
      const p=track.point(dist,lane,1+arc+(a.jumpHeight||0)*f,this.road)
      shot.position.set(p.x,p.y,p.z)
      shot.lookAt(a.x,y+.8,a.z)
    }
    this.burst.visible=a.wreck>0 || a.hit>0
    if(this.burst.visible){
      const blast=this.burst
      const {ring,particles}=blast.userData
      const f=a.wreck?1-a.wreck/wreckTime:1-a.hit/.6
      blast.position.set(a.x,y,a.z)
      blast.scale.setScalar(a.wreck?1:.52)
      ring.scale.setScalar(1+5*f)
      ring.material.opacity=Math.max(0,1-f*2)
      const chunk=this.fragment
      for(let i=0;i<particles.count;i++){
        const angle=i*2.4, radius=.62+f*(2+i%6)
        const height=.67+(4+i%9)*f-13*f*f
        chunk.position.set(cos(angle)*radius,Math.max(.06,height),sin(angle)*radius)
        chunk.rotation.set(f*7,angle,f*4+i)
        const size=(1-f)*(.12+.10*(i%4))
        chunk.scale.set(size,size*.65,size*1.6)
        chunk.updateMatrix()
        particles.setMatrixAt(i,chunk.matrix)
      }
      particles.instanceMatrix.needsUpdate=true
    }
  }
}

export class BattleEffects {
  constructor(scene,track,a,rivals){
    this.track=track
    this.root=new T.Group()
    scene.add(this.root)
    this.local=new DriverEffects(this.root)
    this.others=new Map()
    for(const r of rivals)this.others.set(r.id,new DriverEffects(this.root))
    this.tokens=[pickup(),pickup()]
    this.root.add(...this.tokens)
    this.point={}
  }
  draw(a,car,rivals,racers){
    this.local.update(this.track,a,car.root.visible)
    for(const fx of this.others.values())fx.root.visible=false
    for(const r of rivals){
      if(!r.state.finished)this.others.get(r.id)?.update(this.track,r.state,racers.get(r.id).root.visible)
    }
    for(let i=0;i<this.tokens.length;i++){
      const index=a.nextBattery+i, d=batteryAt(index)
      const token=this.tokens[i]
      token.visible=d<this.track.length-20 && d-a.dist<175
      if(!token.visible)continue
      const p=this.track.point(d,batteryLane(index),0,this.point)
      token.position.set(p.x,p.y,p.z)
      token.rotation.set(p.g,-p.h,p.bank,'YXZ')
      const {box,light}=token.userData
      const phase=a.time*2+i*PI
      box.position.y=light.position.y=1.34+.16*sin(phase*1.5)
      box.rotation.set(.11*cos(phase),phase,.14,'YXZ')
    }
  }
}
