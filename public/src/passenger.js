import * as T from '../vendor/three.js'
import {canvasMap} from './carGeometry.js'

const point=(x,y,d)=>new T.Vector3(x*d,y*d,-d)
const shell=0xe6e6db, graphite=0x171c24, fabric=0x253341, orange=0xf86e39, visor=0x283f50

export function createPassenger(root) {
  const passenger=new T.Group()
  root.add(passenger)
  const materials=new Map()
  function material(color) {
    if(!materials.has(color))materials.set(color,new T.MeshLambertMaterial({color,emissive:0x101219,fog:false}))
    return materials.get(color)
  }
  function mesh(geometry,color,x,y,d,parent=passenger) {
    const object=new T.Mesh(geometry,material(color))
    object.position.copy(point(x,y,d))
    parent.add(object)
    return object
  }
  function oval(x,y,d,w,h,thickness,color) {
    const object=mesh(new T.SphereGeometry(1,16,12),color,x,y,d)
    object.scale.set(w*d,h*d,thickness)
    return object
  }
  function limb(start,end,radius,color) {
    const a=point(...start),b=point(...end)
    const object=new T.Mesh(new T.CapsuleGeometry(radius,a.distanceTo(b),5,10),material(color))
    object.position.copy(a).lerp(b,.5)
    object.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.sub(a).normalize())
    passenger.add(object)
    return object
  }

  oval(1.55,-.66,.44,.35,.54,.061,graphite)
  oval(1.54,-.59,.415,.32,.38,.051,fabric)
  oval(1.52,-.28,.43,.13,.15,.064,graphite)
  for(const side of [-1,1]) {
    oval(1.54+side*.235,-.43,.425,.16,.15,.041,fabric)
    limb([1.54+side*.19,-.374,.394],[1.54+side*.1,-.78,.394],.014,orange)
  }
  // Pivot the shell, visor and mic together about the helmet centre.
  const helmet=new T.Group()
  helmet.position.copy(point(1.52,-.038,.43))
  passenger.add(helmet)
  const firstPart=passenger.children.length
  oval(1.52,-.038,.43,.222,.255,.063,shell).rotation.z=.1
  oval(1.49,.085,.394,.161,.118,.027,shell)
  oval(1.464,-.051,.391,.212,.116,.039,graphite).rotation.z=.09
  oval(1.45,-.042,.374,.193,.082,.025,visor).rotation.z=.09
  oval(1.432,-.009,.357,.134,.022,.008,0x7494a2).rotation.z=.11
  oval(1.471,-.163,.389,.17,.098,.037,shell).rotation.z=.15
  oval(1.566,-.179,.355,.069,.025,.008,orange).rotation.z=.19
  oval(1.676,-.07,.393,.032,.048,.015,graphite)
  oval(1.677,-.07,.381,.017,.021,.007,orange)
  limb([1.52,-.188,.355],[1.395,-.226,.353],.006,graphite)

  for(const part of passenger.children.slice(firstPart))helmet.attach(part)
  helmet.rotation.set(.17,-.14,.56,'ZXY')
  helmet.position.x-=.026
  helmet.position.y+=.013

  limb([1.746,-.46,.416],[1.631,-.71,.399],.040,fabric)
  limb([1.631,-.71,.397],[1.328,-.55,.367],.030,fabric)
  limb([1.317,-.44,.425],[1.214,-.69,.401],.039,fabric)
  limb([1.214,-.69,.397],[.797,-.56,.365],.029,fabric)
  for(const x of [.813,1.315]) {
    oval(x,-.544,.356,.077,.078,.026,graphite)
    oval(x,-.519,.337,.056,.062,.015,0x454f5a)
  }

  const tablet=new T.Group()
  tablet.position.copy(point(1.045,-.426,.355))
  tablet.rotation.set(-.14,-.13,-.09)
  passenger.add(tablet)
  mesh(new T.BoxGeometry(.204,.151,.017),graphite,0,0,0,tablet)
  mesh(new T.BoxGeometry(.203,.148,.008),0x52606c,0,0,-.007,tablet)
  mesh(new T.BoxGeometry(.188,.135,.004),0x0a1017,0,0,-.012,tablet)
  const map=canvasMap(384,272,()=>{})
  map.generateMipmaps=false
  map.minFilter=T.LinearFilter
  const display=new T.Mesh(new T.PlaneGeometry(.179,.126),new T.MeshBasicMaterial({map,fog:false,toneMapped:false}))
  display.position.z=.015
  tablet.add(display)
  const ctx=map.image.getContext('2d')
  let lastDisplay=''
  return (state,note,aspect)=>{
    const fit=Math.min(1,aspect/1.55)
    passenger.matrixAutoUpdate=false
    const height=Math.min(1,fit*1.35)
    passenger.matrix.set(fit,0,1.777*fit-aspect,0,0,height,.32*(1-height),0,0,0,1,0,0,0,0,1)
    passenger.matrixWorldNeedsUpdate=true

    const grade=note?.grade
    const distance=grade?Math.max(0,Math.round((note.at-state.dist)/5)*5):0
    const key=[grade,note?.dir,distance].join('/')
    if(key===lastDisplay)return
    lastDisplay=key
    ctx.fillStyle='#0c1722'
    ctx.fillRect(0,0,384,272)
    const color=grade<3?'#ff7853':grade<5?'#ffca42':'#a6ee88'
    ctx.fillStyle=grade?color:'#7892a5'
    ctx.fillRect(0,0,384,8)
    ctx.font='800 24px Arial,sans-serif'
    ctx.fillText('PACE NOTES',23,42)
    ctx.fillStyle='#172937'
    ctx.fillRect(18,58,348,147)
    ctx.fillStyle='#e9f4fb'
    ctx.textAlign='center'
    if(grade){
      ctx.save()
      ctx.translate(124,132)
      ctx.scale(note.dir===1?1:-1,1)
      ctx.strokeStyle=color
      ctx.lineWidth=15
      ctx.lineJoin='round'
      ctx.beginPath()
      ctx.moveTo(-44,51)
      if(grade<=2)ctx.lineTo(-44,-17)
      else ctx.quadraticCurveTo(-38,-17,19,-17)
      ctx.lineTo(46,-17)
      ctx.moveTo(18,-43)
      ctx.lineTo(46,-17)
      ctx.lineTo(18,9)
      ctx.stroke()
      ctx.restore()
      ctx.font='900 126px Arial,sans-serif'
      ctx.fillText(grade,278,176)
      ctx.font='800 46px Arial,sans-serif'
      ctx.fillText(distance+' m',192,255)
    } else {
      ctx.font='900 49px Arial,sans-serif'
      ctx.fillText('STRAIGHT',192,149)
    }
    ctx.textAlign='left'
    map.needsUpdate=true
  }
}
