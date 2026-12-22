import * as T from '../vendor/three.js'

// Seat-local coordinates. Both occupants face down the road (-Z).
export function createPassenger(root){
  const seat=new T.Group(),head=new T.Group()
  seat.position.set(.93,0,-.115)
  seat.add(head);root.add(seat)
  const suit=0x28384e,trim=0x101925,belt=0xe45224,shell=0xebeae2
  const mats=new Map()
  function add(parent,geo,color,x,y,z){
    if(!mats.has(color))mats.set(color,new T.MeshPhongMaterial({color,emissive:0x0a0c12,fog:false}))
    const m=new T.Mesh(geo,mats.get(color))
    m.position.set(x,y,z);parent.add(m);return m
  }
  function oval(parent,x,y,z,w,h,d,color){
    const m=add(parent,new T.SphereGeometry(1,20,14),color,x,y,z)
    m.scale.set(w,h,d)
    return m
  }
  function limb(a,b,r,color){
    const start=new T.Vector3(...a),end=new T.Vector3(...b)
    const m=add(seat,new T.CapsuleGeometry(r,start.distanceTo(end),4,10),color,0,0,0)
    m.position.lerpVectors(start,end,.5)
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(start).normalize())
  }
  oval(seat,0,-.32,.123,.25,.58,.103,trim)
  oval(seat,0,-.395,0,.214,.335,.147,suit)
  oval(seat,0,-.124,0,.096,.098,.091,trim)
  head.position.set(0,.016,-.025)
  // A fixed downward gaze at the notes rather than tracking the camera.
  head.rotation.set(-.68,.04,0,'YXZ')
  oval(head,0,0,0,.156,.187,.173,shell)
  oval(head,0,.005,-.054,.161,.089,.155,trim)
  oval(head,0,.016,-.075,.159,.067,.141,0x244459)
  oval(head,0,-.091,-.087,.142,.066,.111,shell)
  for(const s of [-1,1]){
    oval(head,s*.155,0,0,.016,.047,.047,trim)
    oval(head,s*.167,0,0,.009,.025,.025,belt)
    limb([s*.111,-.13,-.063],[s*.079,-.46,-.15],.026,belt)
    limb([s*.194,-.193,-.01],[s*.229,-.414,-.11],.073,suit)
    limb([s*.229,-.414,-.11],[s*.144,-.31,-.281],.055,suit)
    oval(seat,s*.136,-.305,-.284,.047,.065,.041,trim)
    limb([s*.096,-.586,-.035],[s*.104,-.56,-.36],.102,suit)
  }
  // The screen faces into the passenger's lap. Only the casing is exposed.
  const pad=add(seat,new T.BoxGeometry(.27,.19,.018),trim,0,-.274,-.29)
  pad.rotation.set(-.72,.35,0,'YXZ')
  add(pad,new T.BoxGeometry(.244,.156,.006),0x344053,0,0,-.01)
}
