import {sight} from './gunnery.js'
import {weather} from './rain.js'
import {hazards,spray} from './hazards.js'
import * as T from '../vendor/three.js'
import {cars,clamp} from './data.js'
import {model} from './parts.js'
import {disposeTree} from './carGeometry.js'
import {createCar} from './car.js'
import {createCockpit} from './cockpit.js'
import {landscape} from './scenery.js'
import {BattleEffects} from './battle-fx.js'
import {climates,sunVector,sky,canvasTexture,mesh} from './landscape.js'
const {abs,max,min,cos,sin,PI,exp}=Math
const ease=(a,b,k)=>a+(b-a)*k
const wrap=x=>x-2*PI*Math.round(x/(2*PI))
const roadShake=a=>a.jumpHeight?0:clamp((a.speed*3.6-100)/67,0,1)
const disposeGroup=o=>{
  o.traverse(node=>{
    if(node.isInstancedMesh)node.dispose()
    if(node.geometry)node.geometry.dispose()
    if(node.material){
      if(node.material.map)node.material.map.dispose()
      node.material.dispose()
    }
  })
  o.removeFromParent()
}
const qualityIndex={low:0,medium:1,high:2}
function chooseAuto(renderer){
  const gl=renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info')
  const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):''
  if(/swiftshader|llvmpipe|mali-4|adreno \(tm\) 5/i.test(gpu) || navigator.deviceMemory<=2 || navigator.hardwareConcurrency<=3)return 0
  if(navigator.deviceMemory<=4 || navigator.maxTouchPoints>0 || !renderer.capabilities.isWebGL2)return 1
  return 2
}

export class Graphics {
  constructor(canvas){
    this.canvas=canvas
    const renderer=this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'})
    renderer.setClearColor(0x0c1320,1)
    renderer.shadowMap.type=T.PCFShadowMap
    this.auto=chooseAuto(renderer)
    this.setQuality('auto')
    this.camera=new T.PerspectiveCamera(55,1,.105,880)
    this.photos=new Map()
    this.resize()
  }
  setQuality(mode){
    this.mode=mode
    this.level=qualityIndex[mode]??this.auto
    this.scale=1
    this.apply()
  }
  apply(){
    this.renderer.shadowMap.enabled=this.level>0
    if(this.level===0)this.renderer.shadowMap.autoUpdate=false
    else this.renderer.shadowMap.autoUpdate=true
    this.resize()
    this.slow=0;this.total=0;this.frames=0
  }
  resize(){
    if(!this.camera)return
    const w=innerWidth,h=innerHeight
    const cap=[510000,1190000,2560000][this.level]
    const ratio=min([1,1.25,1.6][this.level],devicePixelRatio,Math.sqrt(cap/(w*h)))*this.scale
    this.renderer.setSize(max(1,Math.round(w*ratio)),max(1,Math.round(h*ratio)),false)
    this.camera.aspect=w/h
    this.camera.updateProjectionMatrix()
  }
  profile(dt){
    if(this.mode!=='auto' || dt>.3)return
    this.total+=dt;this.frames++
    if(this.total>1.6){
      const fps=this.frames/this.total
      this.slow=fps<43?this.slow+1:0
      this.frames=this.total=0
      if(this.slow>=2){
        if(this.level>0){this.auto=--this.level;this.apply()}
        else if(this.scale>.63){this.scale-=.13;this.resize();this.slow=0}
      }
    }
  }
  // Reuse the main GL context for transparent cutouts in the vehicle picker.
  photo(id,paint){
    const key=id*10+paint
    if(this.photos.has(key))return this.photos.get(key)
    const renderer=this.renderer, car=createCar(id,paint)
    const st=new T.Scene(),cam=new T.PerspectiveCamera(26,2.05,.1,30)
    const light=new T.DirectionalLight('#fff5de',2.38)
    light.position.set(-3.6,6.9,-3.8)
    st.add(new T.HemisphereLight('#eef8ff','#e4d7cd',1.97),light,car.root)
    cam.position.set(-5.7,2.6,-6);cam.lookAt(0,.64,0)
    renderer.setSize(674,328,false)
    renderer.setClearColor(0,0)
    renderer.render(st,cam)
    const data=this.canvas.toDataURL('image/webp',.94)
    car.dispose()
    this.photos.set(key,data)
    this.resize();renderer.setClearColor(0x0c1320,1)
    return data
  }
  async workshop(id,paint){
    const {createWorkshop}=await import('./workshop.js')
    return new Workshop(this,id,paint,createWorkshop)
  }
  stage(track,state,paint,rivals=[]){return new Stage(this,track,state,paint,rivals)}
}

class Workshop {
  constructor(g,id,paint,build){
    this.g=g
    this.scene=new T.Scene()
    this.bay=build(this.scene,g.renderer)
    this.angle=-.68
    this.height=2.14
    this.change(id,paint)
  }
  preview(i,n){
    if(this.part)disposeTree(this.part)
    this.part=null
    this.car.wheels[0].visible=true
    this.slot=i
    if(i==null)return
    const close=i>=4&&i<=6
    this.car.wheels[0].visible=!close
    this.part=model(i,n,!close,close).attach(this.scene,new T.MeshPhongMaterial({vertexColors:true}),false,false)
  }
  change(id,paint){
    if(this.part)this.preview(null)
    if(this.car){this.car.root.removeFromParent();this.car.dispose()}
    this.car=createCar(id,paint)
    this.scene.add(this.car.root)
  }
  hitNumber(xNDC,yNDC){
    return this.car.hitNumber(this.g.camera,xNDC,yNDC)
  }
  draw(){
    const {camera:cam,renderer}=this.g
    const radius=7.02
    cam.fov=2*Math.atan(Math.tan(35*PI/360)*max(1,1.27/cam.aspect))*180/PI
    cam.position.set(-radius*sin(this.angle),this.height,-radius*cos(this.angle))
    cam.lookAt(0,.73,0)
    if(this.part){
      const wheel=this.car.wheels[0].position
      const close=this.slot>=4&&this.slot<=6
      if(close){
        cam.position.set(wheel.x-2.65,1.03,wheel.z-.94)
        cam.lookAt(wheel.x,.11,wheel.z-.28)
        this.part.position.copy(wheel)
        this.part.position.x-=.12
        if(this.slot===4)this.part.position.y+=.055
        this.part.rotation.y=-1.82
        this.part.scale.setScalar(this.slot===4?.29:.37)
      }else{
        cam.position.set(-5.3,2.45,-6.8)
        cam.lookAt(0,-.26,0)
        const height=3.8*Math.tan(cam.fov*PI/360)
        this.part.position.set((cam.aspect<1.2?-.55:-.37)*height*cam.aspect,height*.28,-3.8)
        this.part.position.applyQuaternion(cam.quaternion).add(cam.position)
        this.part.rotation.y=-2.03
        this.part.scale.setScalar(height*min(.285,cam.aspect*.28))
      }
    }
    cam.updateProjectionMatrix()
    renderer.render(this.scene,cam)
  }
  dispose(){
    this.car.dispose()
    if(this.part)disposeTree(this.part)
    this.bay.dispose()
    this.g.apply()
  }
}

// One GPU point buffer for gravel plumes, tyre smoke and snow.
class Dust {
  constructor(scene,id){
    const count=this.count=134
    const g=new T.BufferGeometry()
    this.pos=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
    this.size=new T.BufferAttribute(new Float32Array(count),1).setUsage(T.DynamicDrawUsage)
    this.alpha=new T.BufferAttribute(new Float32Array(count),1).setUsage(T.DynamicDrawUsage)
    g.setAttribute('position',this.pos);g.setAttribute('extent',this.size);g.setAttribute('opacity',this.alpha)
    const m=new T.ShaderMaterial({
      uniforms:{tint:{value:new T.Color(['#e3bc90','#cfd8df','#ffbc70','#e9efff','#eed299','#aeccf7','#94888a'][id])},scale:{value:720}},
      transparent:true,depthWrite:false,
      vertexShader:`attribute float extent,opacity; varying float a;uniform float scale;
      void main(){vec4 mv=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(extent*scale/max(.02,-mv.z),1.,310.);a=opacity;
      }`,
      fragmentShader:`uniform vec3 tint; varying float a;void main(){
        vec2 uv=gl_PointCoord-.5;
        float s=dot(uv,uv);
        gl_FragColor=vec4(tint,a*(1.-smoothstep(.01,.242,s)));
        #include <colorspace_fragment>
      }`
    })
    this.points=new T.Points(g,m);this.points.frustumCulled=false;this.points.renderOrder=3
    scene.add(this.points)
    this.free=0;this.id=id
    this.life=new Float32Array(count)
    this.drift=new Float32Array(count)
    this.strength=new Float32Array(count)
    this.time=0
  }
  emit(a){
    const v=abs(a.speed)
    if(v<3)return
    const s=this.id===1||this.id===5?max(a.offroad,a.skid*.55):.43+a.offroad*.41+a.skid*.28
    if(s<.08)return
    for(let j=-1;j<=1;j+=2){
      const i=this.free
      this.pos.setXYZ(i,a.x-1.66*sin(a.heading)+j*.83*cos(a.heading),a.y+.08,a.z+1.66*cos(a.heading)+j*.83*sin(a.heading))
      this.size.setX(i,.34+Math.random()*.38)
      this.life[i]=.71+Math.random()*.28;this.strength[i]=min(1,v/11)*s*.46
      this.drift[i]=(Math.random()-.5)*2.6+j
      this.free=(i+1)%this.count
    }
  }
  burst(a){
    for(let j=0;j<18;j++){
      const i=this.free
      const side=Math.random()*2-1
      this.pos.setXYZ(i,a.x+1.65*sin(a.heading)+side*cos(a.heading),a.y+a.jumpHeight+.16,a.z-1.65*cos(a.heading)+side*sin(a.heading))
      this.size.setX(i,.4+Math.random()*.5)
      this.life[i]=.55+Math.random()*.4
      this.strength[i]=.55
      this.drift[i]=side*6
      this.free=(i+1)%this.count
    }
  }
  update(dt,height){
    this.points.material.uniforms.scale.value=height
    for(let i=0;i<this.count;i++){
      if(this.life[i]<=0)continue
      this.life[i]-=dt
      const t=max(0,this.life[i])
      this.size.array[i]+=dt*2.9
      this.alpha.array[i]=t*this.strength[i]
      this.pos.array[i*3]+=dt*this.drift[i]
      this.pos.array[i*3+1]+=dt*.97
    }
    this.pos.needsUpdate=this.alpha.needsUpdate=this.size.needsUpdate=true
  }
}

class Marks {
  constructor(scene) {
    this.count=320;this.next=0
    this.pos=new T.BufferAttribute(new Float32Array(this.count*18),3).setUsage(T.DynamicDrawUsage)
    const g=new T.BufferGeometry();g.setAttribute('position',this.pos)
    const m=new T.MeshBasicMaterial({color:0x221a15,transparent:true,opacity:.32,depthWrite:false,side:T.DoubleSide,
       polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
    this.object=mesh(scene,g,m,false,false)
    this.object.frustumCulled=false
    this.prev=new T.Vector3()
    this.has=false
  }
  update(a){
    if(a.jumpHeight || (a.skid<.26 && a.brake<.58)||a.speed<3){this.has=false;return}
    const dx=cos(a.heading),dz=sin(a.heading)
    const x=a.x-dz*1.28,z=a.z+dx*1.28,y=a.y+.024-sin(a.pitch-a.bodyPitch)*1.28
    const p=this.prev
    const len=(p.x-x)**2+(p.z-z)**2
    if(len<.058 && this.has)return
    if(this.has && len<8){
      for(let s=-1;s<=1;s+=2){
        let i=this.next*6
        for(let k=0;k<6;k++){
          const last=k===0||k===2||k===3
          const u=s*.795+(k===2||k===3||k===4?.106:-.106)
          const bank=a.roll-a.bodyRoll-a.tumble
          this.pos.setXYZ(i++,last?p.x+this.dx*u:x+dx*u,(last?p.y:y)+u*bank,last?p.z+this.dz*u:z+dz*u)
        }
        this.next=(this.next+1)%this.count
      }
      this.pos.needsUpdate=true
    }
    this.dx=dx;this.dz=dz;p.set(x,y,z);this.has=true
  }
}

class Stage {
  constructor(g,t,a,paint,rivals){
    this.g=g;this.t=t;this.id=t.cfg.id;this.c=climates[this.id]
    const scene=this.scene=new T.Scene()
    this.scenery=landscape(scene,t)
    hazards(scene,t)
    this.spray=spray(scene)
    this.viewTurn=new T.Quaternion()
    this.eye=new T.Euler(0,0,0,'YXZ')
    this.pan=this.nod=0
    this.sky=sky(scene,this.id)
    scene.fog=new T.FogExp2(this.c.fog,.0062)
    scene.add(new T.HemisphereLight(this.c.ambient,this.c.bounce,this.c.fill))
    this.sun=new T.DirectionalLight(this.c.sun,this.c.light)
    this.beam=sunVector(this.id)
    this.weather=weather(scene,this.sky,this.sun,this.id)
    this.sun.castShadow=true
    const sh=this.sun.shadow
    sh.mapSize.setScalar(g.level===2?2048:1024)
    Object.assign(sh.camera,{near:1,far:162,top:36,left:-36,right:36,bottom:-36})
    sh.normalBias=.025;sh.bias=-.00028;sh.radius=1.4
    scene.add(this.sun,this.sun.target)
    this.car=createCar(a.car,paint)
    this.paint=paint
    scene.add(this.car.root)
    this.racers=new Map()
    for(const r of rivals){
      const other=createCar(r.car,r.paint,true)
      if(r.ghost){
        other.root.traverse(o=>{
          if(o.material){o.material.transparent=true;o.material.opacity=.32;o.material.depthWrite=false}
        })
      }
      scene.add(other.root);this.racers.set(r.id,other)
    }
    this.camHeading=a.heading;this.camGrade=a.pitch
    this.point=new T.Vector3();this.road={}
    this.dust=new Dust(scene,this.id)
    this.marks=new Marks(scene)
    this.boostFov=0
    if(t.battle)this.effects=new BattleEffects(scene,t,a,rivals)
    this.timer=0
    if(this.id===3 || this.id===5){
      // A wide driving light follows the actual pitch of the car. On low
      // power, use a single projected pool of light to keep shading inexpensive.
      this.light=new T.SpotLight('#fffae9',335,41,.48,.73,1.16)
      scene.add(this.light,this.light.target)
      const lightMap=canvasTexture(128,256,(ctx,w,h)=>{
        ctx.scale(1,2)
        const grad=ctx.createRadialGradient(64,64,1,64,64,64)
        grad.addColorStop(0,'#ffffddaa');grad.addColorStop(.55,'#ffeebb66');grad.addColorStop(1,'#ffeebb00')
        ctx.fillStyle=grad;ctx.fillRect(0,0,w,h)
      })
      this.lamp=mesh(scene,new T.PlaneGeometry(10,22),new T.MeshBasicMaterial({map:lightMap,transparent:true,opacity:.85,depthWrite:false,
        blending:T.AdditiveBlending,depthTest:true,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3}),false,false)
      this.lamp.renderOrder=-1
    }
  }
  place(car,a,dt){
    const clearance=a.crashLeft?.79*(1-cos(a.roll))+.16*abs(sin(a.roll)):0
    car.root.position.set(a.x,a.y+a.jumpHeight+clearance+.015,a.z)
    const grade=a.pitch-a.bodyPitch,bank=a.roll-a.bodyRoll-a.tumble
    this.t.at(a.dist,this.road)
    const theta=a.heading-this.road.h
    car.root.rotation.set(grade*cos(theta)+bank*sin(theta),-a.heading,bank*cos(theta)-grade*sin(theta)+a.tumble,'YXZ')
    car.setAirHeight(a.jumpHeight+clearance,a.jumpHeight?Math.atan(this.road.g)-grade:0)
    const vibration=roadShake(a)
    const shake=sin(a.time*66)*vibration
    car.update(dt,a.speed,a.steer,a.brake,a.bodyPitch,a.bodyRoll+shake*.007,a.heave+shake*.014)
  }
  draw(a,dt,view=0,rivals=[],lookBack=false,replay=null){
    const {camera:cam,renderer,level}=this.g
    this.scenery.update(a,level,dt)
    this.spray(a)
    this.weather(a,level)
    this.sky.position.set(a.x,a.y,a.z)
    this.t.at(a.dist+20,this.road)
    // Keep the shadow camera close to the player and snap its target to the texel grid.
    const texel=72/this.sun.shadow.mapSize.x
    const snap=v=>Math.floor(v/texel)*texel
    this.sun.target.position.set(snap(this.road.x),snap(this.road.y),snap(this.road.z))
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.beam,81)
    this.place(this.car,a,dt)
    const driver=view===3&&!lookBack
    const close=driver || view===2&&!lookBack
    this.car.root.visible=!a.wreck && !close
    if(driver && !this.cockpit){
      this.scene.add(cam)
      this.cockpit=createCockpit(cam,a.car,this.paint,this.t)
    }
    if(this.cockpit)this.cockpit.root.visible=driver && !a.wreck
    if(this.lamp){
      this.lamp.visible=level===0
      this.light.visible=level>0
      const x=sin(a.heading),z=-cos(a.heading)
      this.light.position.set(a.x+x*1.92,a.y+a.jumpHeight+.872+a.pitch*1.92,a.z+z*1.92)
      this.light.target.position.set(a.x+x*13,a.y+a.pitch*13-.33,a.z+z*13)
      this.t.at(a.dist+9,this.road)
      this.lamp.position.set(a.x+sin(a.heading)*11,this.road.y+.38,a.z-cos(a.heading)*11)
      this.lamp.rotation.set(-PI/2+this.road.g,-a.heading,0,'YXZ')
    }
    for(const car of this.racers.values())car.root.visible=false
    this.timer-=dt
    const emit=this.timer<=0&&dt>0
    if(emit){
      this.timer=level===0?.054:.023
      if(!a.jumpHeight)this.dust.emit(a)
    }
    for(const r of rivals){
      const state=r.state,other=this.racers.get(r.id)
      if(!other || !state || state.finished || state.wreck)continue
      const d=state.dist-a.dist
      if(abs(d)>[116,175,228][level])continue
      if(abs(d)<4.4 && abs(state.offset-a.offset)<1.72 || (d<0&&d>-8 && abs(state.offset-a.offset)<1.56))continue
      let masked=false
      for(const opponent of this.racers.values()){
        if(opponent.root.visible && abs(opponent.root.position.x-state.x)<2.1 && abs(opponent.root.position.z-state.z)<3.8){
          masked=true;break
        }
      }
      if(masked)continue
      other.root.visible=true
      this.place(other,state,dt)
      if(emit && !r.ghost && !state.jumpHeight && d>-5&&d<46)this.dust.emit(state)
    }
    if(replay?.hit&&!replay.burst){
      this.dust.burst(a)
      replay.burst=true
    }
    this.dust.update(dt,renderer.domElement.height)
    if(!replay)this.marks.update(a)
    this.effects?.draw(a,this.car,rivals,this.racers)
    if(replay){
      // Fixed roadside tripod panning with the actual pre-impact trajectory.
      const p=replay.camera
      cam.position.set(p.x,p.y,p.z)
      cam.lookAt(a.x,a.y+a.jumpHeight+.72,a.z)
      const distance=Math.hypot(p.x-a.x,p.z-a.z)
      cam.fov=clamp(2*Math.atan((2.7+distance*.077)/distance/max(.43,min(1,cam.aspect)))*180/PI,17,88)
      cam.updateProjectionMatrix()
      renderer.render(this.scene,cam)
      return
    }
    if(this.gunnerAim){
      const ray=sight(a,this.gunnerAim)
      cam.position.set(ray.x,ray.y,ray.z)
      cam.lookAt(ray.x+ray.dx,ray.y+ray.dy,ray.z+ray.dz)
      cam.fov=70
      cam.updateProjectionMatrix()
      renderer.render(this.scene,cam)
      return
    }
    const v=max(0,a.speed)
    const velHeading=a.heading+Math.atan2(a.side,max(v,8))*.62
    const diff=wrap(velHeading-this.camHeading)
    this.camHeading+=diff*(1-exp(-dt*7.7))
    this.camGrade=ease(this.camGrade,a.pitch-a.bodyPitch,1-exp(-dt*9))
    const wide=view===1
    // Follow the driver's gaze into the turn, then look through a slide
    // along the velocity vector. Limit it so the road stays in view.
    const gaze=clamp(a.yaw*.12+Math.atan2(a.side,max(v,8))*.56,-.16,.16)
    this.gaze=ease(this.gaze||0,driver?gaze:0,1-exp(-dt*8))
    const heading=(close?a.heading:this.camHeading)+(lookBack?PI:0)+(driver?this.gaze:0)
    const sx=sin(heading),sz=-cos(heading),portrait=cam.aspect<1.08
    const back=driver?.1:close?-.95:(wide?8.8:6.64)+(portrait?1.55:0)+min(v*.012,.64)
    // Tie the camera's vibration to the simulation clock, independent of FPS.
    const vibration=roadShake(a)
    const rattle=vibration*(.67*sin(a.time*54)+.33*sin(a.time*75))
    const landing=sin(a.time*39)*a.landing
    const bump=a.heave*.48+sin(a.time*83)*a.impact*.057+rattle*.047+landing*.038
    const up=driver?1.24:close?1.36:wide?3.74:2.67
    this.t.at(a.dist+(lookBack?back:-back),this.road)
    const ground=max(a.y-this.camGrade*back*(lookBack?-1:1),this.road.y-.52)
    const across=(driver?-.29:0)+vibration*sin(a.time*45)*.022
    const lift=a.jumpHeight*(close?1:.76)
    cam.position.set(a.x-sx*back-sz*across,ground+up+bump+lift,a.z-sz*back+sx*across)
    // Slide the boom back toward the road at the edge of the course.
    // This keeps the camera inside the roadside trees and timing pylons.
    const lateral=(cam.position.x-this.road.x)*this.road.cos+(cam.position.z-this.road.z)*this.road.sin
    const limit=this.t.half-.24
    const shift=close?0:clamp(lateral,-limit,limit)-lateral
    const dx=this.road.cos*shift,dz=this.road.sin*shift
    cam.position.x+=dx;cam.position.z+=dz
    this.t.at(a.dist+(lookBack?-14:14),this.road)
    const grade=clamp((this.road.y-a.y-lift)/14,-.205,.15)
    const angle=driver?.155:close?.049:wide?.217:.173
    const tilt=angle-(driver?a.bodyPitch*.32:0)-grade*.78-this.camGrade*.22*(lookBack?-1:1)+rattle*.003+landing*.002
    const center=18/max(back+1,1)
    this.point.set(cam.position.x+sx*18-dx*center,cam.position.y-tilt*18,cam.position.z+sz*18-dz*center)
    cam.lookAt(this.point)
    cam.rotateZ(clamp(a.roll*(driver?.57:.24),-.058,.058)+vibration*sin(a.time*52)*.003)
    this.boostFov=ease(this.boostFov,a.nitro>0?6:0,1-exp(-dt*6))
    cam.fov=(driver?portrait?88:78:(close?67:wide?56:52)+min(7,v*.155)+(portrait?9:0))+this.boostFov
    cam.updateProjectionMatrix()
    if(driver){
      const k=1-exp(-dt*13)
      this.eye.y=ease(this.eye.y,-this.pan,k)
      this.eye.x=ease(this.eye.x,this.nod,k)
      this.viewTurn.setFromEuler(this.eye)
      cam.quaternion.multiply(this.viewTurn)
      this.cockpit.update(a,dt,this.gaze/Math.tan(cam.fov*PI/360),this.viewTurn)
    }
    renderer.render(this.scene,cam)
  }
  finish(a){
    const {camera,renderer}=this.g
    if(this.cockpit)this.cockpit.root.visible=false
    if(this.effects)this.effects.root.visible=false
    const t=this.t
    this.car.root.visible=true
    this.place(this.car,a,0)
    for(const c of this.racers.values())c.root.visible=false
    if(this.lamp){this.lamp.visible=false;this.light.visible=false}
    const sign=a.offset>0?-1:1
    const p=t.point(a.dist+(camera.aspect<.95?9.4:6.2),clamp(a.offset+sign*3.45,-3,3),1.28,this.road)
    camera.position.set(p.x,p.y,p.z)
    camera.fov=43
    camera.lookAt(a.x,a.y+1.12,a.z)
    camera.updateProjectionMatrix()
    renderer.render(this.scene,camera)
  }
  project(r,out){
    const car=this.racers.get(r.id)
    if(!car?.root.visible)return false
    this.point.copy(car.root.position);this.point.y+=2.03
    this.point.project(this.g.camera)
    if(this.point.z>1||this.point.z<0||abs(this.point.x)>.99||abs(this.point.y)>.95)return false
    out.x=(this.point.x+1)*innerWidth*.5
    out.y=(1-this.point.y)*innerHeight*.5
    return true
  }
  dispose(){
    this.cockpit?.dispose()
    this.g.camera.removeFromParent()
    this.scenery.dispose()
    this.car.root.removeFromParent();this.car.dispose()
    for(const car of this.racers.values()){car.root.removeFromParent();car.dispose()}
    this.sun.shadow.dispose()
    disposeGroup(this.scene)
  }
}
