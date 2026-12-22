import * as T from '../vendor/three.js'
import {random} from './data.js'
import {rainAt,fogAt} from './weather.js'

// A camera-local volume of world-aligned rain streaks. No per-drop objects.
export function weather(scene,sky,sun,id){
  const rand=random(301+id),count=1350,positions=new Float32Array(count*6)
  const geometry=new T.BufferGeometry()
  const attribute=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position',attribute)
  const drops=new T.LineSegments(geometry,new T.LineBasicMaterial({
    color:0xdbeaff,transparent:true,depthWrite:false,fog:true
  }))
  const seeds=Float32Array.from({length:count*3},()=>rand())
  scene.add(drops)
  drops.frustumCulled=false
  const clear=scene.fog.color.clone(),clouds=new T.Color(id===5?0x354159:0x95a6b2)
  const light=sun.intensity,skyFx=sky.userData.weather
  return (a,level)=>{
    const rain=rainAt(id,a.time),fog=fogAt(id,a.time)
    const cover=Math.min(1,rain*.78+fog*.95)
    sun.intensity=light*(1-cover*.7)
    scene.fog.density=[.0095,.0069,.0052][level]+fog*.017+rain*.002
    scene.fog.color.copy(clear).lerp(clouds,cover)
    skyFx.cloud.value=cover
    skyFx.mist.value.copy(scene.fog.color)
    drops.visible=rain>.02
    if(!drops.visible)return
    const n=Math.floor([380,820,count][level]*rain)
    const dx=Math.sin(a.heading)*a.speed*.016,dz=-Math.cos(a.heading)*a.speed*.016
    drops.position.set(a.x,a.y+a.jumpHeight,a.z)
    drops.material.opacity=.19+.18*rain
    for(let j=0;j<n;j++){
      const k=j*3,i=k*2
      const x=seeds[k]*36-18,y=9-(seeds[k+1]*12+a.time*18)%12,z=seeds[k+2]*36-18
      positions[i]=x;positions[i+1]=y;positions[i+2]=z
      positions[i+3]=x+.075-dx;positions[i+4]=y-.38;positions[i+5]=z-dz
    }
    geometry.setDrawRange(0,n*2)
    attribute.needsUpdate=true
  }
}
