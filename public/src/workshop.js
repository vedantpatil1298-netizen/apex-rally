// The service bay is built once per visit. Static parts are batched by finish.
// Directional lighting gives the car a live contact shadow, while the walls,
// shelving and windows use baked light on the concrete for weaker GPUs.
import * as T from '../vendor/three.js';
import { Batch, canvasMap, disposeTree, mix, sides, sum, tint } from './carGeometry.js';
import { random, clamp } from './data.js';

const rail=0xe56929, steel=0x657082, dark=0x313746, charcoal=0x202530;
const paper=0xf2ede2, wall=0xd4cec1, timber=0xb4865e, gold=0xffbb18;
const whiteUV=[[0,0],[1,0],[1,1],[0,1]];
function polygon(c,color,points) {
  c.fillStyle=color;c.beginPath();c.moveTo(...points[0]);
  for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
  c.closePath();c.fill();
}

// Tiled concrete, with cast light through the panes and dark contact areas
// beneath the benches. One mipmapped map covers the entire building.
function floorTexture(low) {
  const size=low?1024:2048, rand=random(359);
  return canvasMap(size,size,c=>{
    c.scale(size/22,size/22);c.translate(11,11);
    c.fillStyle='#aaa7a5';c.fillRect(-11,-11,22,22);
    const spot=(x,z,rx,rz,color,width=.1)=>{
      c.save();c.translate(x,z);c.scale(rx,rz);
      const g=c.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,color);g.addColorStop(width,color);g.addColorStop(1,'rgba(0,0,0,0)');
      c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
    };
    const g=c.createRadialGradient(.4,.4,0,.4,.4,12);
    g.addColorStop(0,'#e9dfc8');g.addColorStop(.33,'#d6cdbc');g.addColorStop(.78,'#a5a09c');g.addColorStop(1,'#797979');
    c.fillStyle=g;c.fillRect(-11,-11,22,22);
    for(let i=0;i<300;i++){
      const x=rand()*22-11,z=rand()*22-11;
      spot(x,z,.2+2*rand(),.2+2*rand(),rand()<.45?'#fff7e710':'#51546b0a');
    }
    for(let x=-11;x<11;x+=2)for(let z=-11;z<11;z+=2) {
      c.fillStyle=rand()<.5?'#1f303909':'#fff2df09';c.fillRect(x,z,2,2);
      c.fillStyle='#3a363552';c.fillRect(x,z,.016,2);c.fillRect(x,z,2,.016);
      c.fillStyle='#fffdf04f';c.fillRect(x+.016,z,.012,2);c.fillRect(x,z+.016,2,.012);
    }
    // Soft rubber tracks from cars entering and leaving the workshop.
    for(let k=0;k<22;k++){
      const x=rand()*9-4.5, z=rand()*18-9;
      const angle=rand()*1.4-.7;
      c.save();c.translate(x,z);c.rotate(angle);
      for(let j=0;j<4;j++){
        c.fillStyle='#372b2409';c.fillRect(j*.046,0,.036,rand()*2.3+1.4);
      }
      c.restore();
    }
    for(let i=0;i<(low?1800:9500);i++) {
      c.fillStyle=rand()<.5?'#13151618':'#fff3c318';
      c.fillRect(22*rand()-11,22*rand()-11,.009+rand()*.035,.014);
    }
    for(const s of sides) {
      spot(s*10.6,0,4.3,17,'#16162672',.09);
      spot(0,s*10.2,15,4.9,'#191a2a78',.15);
      for(const z of [-7.5,-4.5,-.5,3.2,6.8])spot(s*8.9,z,2.9,2.6,'#1618277c',.31);
      for(const x of [-8,-6.1,-2.2,2.1,5.2,8.4])spot(x,s*8.5,3.2,2.2,'#16182778',.29);
    }
    // Ground each batched prop without a separate plane or shadow pass.
    for(const x of [-4.6,-.35,3.9,8.15])spot(x,6.84,.85,.49,'#1115238e');
    for(const x of [-3.441,3.048]) {
      const z=x<0?6.431:6.717;
      spot(x,z,1.33,.609,'#181420af',.46);
      for(const s of sides)spot(x+s*.597,z-.211,.26,.14,'#18142099',.28);
    }
    for(const s of sides) {
      for(const [x,z,dx,dz] of [[8.624,3.72,.704,2.793],[8.727,-.42,.557,2.146],[8.048,-.42,.44,.46],[8.729,-4.602,.648,2.391],[8.292,1.41,.52,.676],[7.511,-2.158,.443,.423]]) {
        spot(s*x,s*z,dx,dz,'#191823a3',.53);
      }
      for(const z of [2.713,3.501,4.247])spot(s*8.09,-s*z,.641,.626,'#1a1824ab',.6);
      for(const z of [2.798,4.727])for(const j of sides)spot(s*8.392,s*(z+j*.737),.345,.232,'#100e19a7',.39);
    }
    for(const [x,z] of [[7.69,6.51],[7.172,6.083],[-5.433,6.947],[1.722,7.376]])spot(x,z,.712,.48,'#1f1a1ebe',.4);
    for(const s of sides)for(const f of sides) {
      c.fillStyle='#ffb232b8';
      c.fillRect(s*1.77,f*3.15,-s*.77,-f*.071);
      c.fillRect(s*1.77,f*3.15,-s*.071,-f*.89);
      c.fillStyle='#fffbee72';
      c.fillRect(s*1.75,f*2.12,-s*.04,-f*1.09);
    }
    c.save();
    c.transform(1,.27,-.29,1,0,0);
    for(const [x,z] of [[-6,-3],[-2,3.9],[4.5,-7.3]]) {
      for(let i=0;i<3;i++)for(let j=0;j<4;j++){
        c.fillStyle='#fffad958';
        c.fillRect(x+i*1.16,z+j*.906,1.09,.838);
      }
    }
    c.restore();
  });
}
function mountainView(){
  const rand=random(84);
  return canvasMap(1024,512,c=>{
    const g=c.createLinearGradient(0,0,0,512);
    g.addColorStop(0,'#95c5e7');g.addColorStop(.46,'#fff1c7');g.addColorStop(1,'#fdf0dc');
    c.fillStyle=g;c.fillRect(0,0,1024,512);
    for(let i=0;i<3;i++){
      const pts=[[0,512]];
      for(let x=-20;x<1100;x+=24)pts.push([x,186+i*94-63*Math.sin(x*.013+i)-48*rand()]);
      pts.push([1096,512]);polygon(c,['#e1eff6','#b1c4d0','#899fab'][i],pts);
    }
    for(let i=0;i<65;i++) {
      const x=rand()*1024,y=444+rand()*94,h=104+rand()*189;
      const col=i<36?'#7896a6':'#557888';
      c.fillStyle=col;c.fillRect(x-2,y-h,4,h);
      for(let k=0;k<8;k++){
        const w=h*(.059+.024*k),z=y-h+k*h*.102;
        polygon(c,col,[[x,z],[x-w,z+h*.237],[x-w*.5,z+h*.197],[x-w*.615,z+h*.26],[x+.04*h,z+h*.207],[x+w,z+h*.231]]);
      }
    }
    c.fillStyle='#fff1ce67';c.fillRect(0,0,1024,512);
    const glow=c.createRadialGradient(732,112,0,732,112,423);
    glow.addColorStop(0,'#fffbe6cf');glow.addColorStop(1,'#ffeabe00');
    c.fillStyle=glow;c.fillRect(0,0,1024,512);
  });
}
function teamBanner() {
  return canvasMap(1024,256,c=>{
    c.fillStyle='#202734';c.fillRect(0,0,1024,256);
    for(let i=0;i<7;i++)for(let j=0;j<6;j++){
      if((i+j)%2)continue;
      const x=1016-43*i-9*j,y=43*j;
      polygon(c,'#34404d',[[x,y],[x+43,y],[x+34,y+43],[x-9,y+43]]);
    }
    for(let i=0;i<3;i++) {
      const x=23+i*38;
      polygon(c,i===0?'#92582e':i===1?'#d18124':'#ffbc19',[[x,189],[x+28,189],[x+85,65],[x+57,65]]);
    }
    c.fillStyle='#ffffff';c.font='italic 1000 139px Arial, Helvetica, sans-serif';
    c.fillText('VEDANT’S RALLY GAME',183,174,386);
    c.fillStyle='#ffbf20';c.fillText('RALLY',575,174,431);
    c.fillRect(0,237,1024,19);
  });
}

function stairs(b) {
  const x0=-4.59,x1=-9.1,z=7.44,steps=17;
  const h=3.07;
  const p=(k,side,y=0)=>[mix(x0,x1,k/steps),h*(1-k/steps)+y,z+side*.516];
  for(let i=0;i<steps;i++) {
    b.box([mix(x0,x1,(i+.5)/steps),h*(1-(i+.5)/steps),z],[.31,.083,1.03],timber);
  }
  for(const side of sides) {
    b.bar(p(0,side,-.063),p(steps,side,-.063),.124,steel,.246);
    for(let i=0;i<=steps;i+=4)b.bar(p(i,side),p(i,side,1.03),.047,rail);
    for(const y of [.49,1.01])b.bar(p(0,side,y),p(steps,side,y),.054,rail);
  }
}
function plant(b,x,y,z,seed) {
  const rand=random(seed);
  b.tube([x,y,z],[x,y+.25,z],.125,0x9a5437,8,.178);
  b.tube([x,y+.246,z],[x,y+.26,z],.16,0x513f2e,8);
  for(let i=0;i<7;i++){
    const a=rand()*6.28,l=rand()*.22+.13;
    const p0=[x,y+.24,z],p1=[x+Math.cos(a)*l,y+.4+rand()*.25,z+Math.sin(a)*l];
    b.bar(p0,p1,.02,0x5d7639);
    b.face([p0,sum(p1,[-.096,.016,.034]),sum(p1,[0,.102,.035]),sum(p1,[.111,.051,-.012])],i%2?0x558742:0x96ac43,-3);
  }
  for(let j=0;j<3;j++){
    const a=rand()*.36-.18,dx=x+a;
    const top=[dx,y+.27,z-.14],middle=[dx,y+.096,z-.514],end=[dx+.02,y-rand()*.69-.176,z-.52];
    b.bar(top,middle,.017,0x548038);
    b.bar(middle,end,.017,0x548038);
    const steps=Math.max(2,(middle[1]-end[1])*14|0);
    for(let k=0;k<steps;k++){
      const px=dx+(k%2?-.043:.056);
      b.box([px,mix(middle[1],end[1],k/steps),z-.539],[.113,.116,.036],k%2?0x698c3c:0x87b84d,[.16,.3,rand()-.5]);
    }
  }
}
function upperDeck(b,light) {
  // Raised storage mezzanine with orange safety rails, timber stair and plants.
  b.box([3.13,2.91,8.42],[15.47,.304,3.24],0x9d9e98);
  b.box([3.13,3.066,8.42],[15.47,.048,3.24],timber);
  for(const x of [-4.6,-.35,3.9,8.15]){
    b.box([x,1.402,6.889],[.19,2.804,.19],0x8b949f);
    b.box([x,.035,6.889],[.397,.07,.397],steel);
    b.box([x,2.67,6.889],[.284,.21,.284],0x868991);
    b.bar([x,2.42,6.889],[x+.479,2.782,6.889],.112,steel);
    b.bar([x,2.42,6.889],[x-.479,2.782,6.889],.112,steel);
  }
  for(let i=0;i<14;i++)b.box([-4.59+1.181*i,3.587,6.93],[.057,1.057,.057],rail);
  for(const y of [3.246,3.629,4.084])b.box([3.1,y,6.927],[15.4,.063,.065],rail);
  for(const x of [-2.75,1.77,5.82,9.5]){
    b.box([x,2.682,7.645],[2.378,.117,.31],steel);
    light.box([x,2.619,7.645],[2.32,.022,.276],0xfff2c6);
  }
  for(const x of [-3.7,.39,1.12,4.57,7.21])plant(b,x,3.09,7.223,747+x*100);
  for(const x of [-1.76,4.51,5.38,8.649]) {
    b.box([x,3.42,8.453],[.795,.66,.738],0x9e7652);
    b.box([x,3.42,8.08],[.126,.67,.017],0xd9b887);
    b.box([x-.195,3.46,8.074],[.233,.105,.025],paper);
  }
  // Lounge on the deck overlooking the rally bay.
  b.box([1.53,3.466,8.601],[2.31,.503,.805],0x758355);
  b.box([1.53,3.81,8.889],[2.31,.57,.236],0x68764b);
  for(const s of sides)b.box([1.53+s*1.124,3.636,8.602],[.203,.475,.789],0x697853);
  stairs(b);
}
function shelf(b,x,z,w,rand) {
  for(const side of sides)for(const d of sides)b.box([x+side*(w*.5-.038),1.205,z+d*.314],[.067,2.41,.071],steel);
  for(let k=0;k<4;k++){
    const y=.226+k*.607;
    b.box([x,y,z],[w,.064,.702],rail);
    b.box([x,y+.031,z],[w,.022,.634],0xc3c5bf);
    const count=Math.max(2,Math.round(w/.53));
    for(let j=0;j<count;j++){
      if(rand()<.156)continue;
      const sx=w/count-.07,sz=.24+rand()*.274,sy=.20+rand()*.302;
      const px=x-w*.5+(j+.5)*w/count,pz=z+(rand()-.5)*.07;
      const type=rand();
      if(type<.25){
        const color=type<.086?0x516c77:0x7a844d;
        b.box([px,y+.191,pz],[sx,.295,sz],color);
        b.box([px,y+.368,pz],[sx+.024,.063,sz+.04],tint(color,.67));
        b.box([px,y+.25,pz-sz*.5],[.126,.038,.016],charcoal);
      } else {
        b.box([px,y+.043+sy*.5,pz],[sx,sy,sz],rand()<.53?0xa97449:0xc68f5c);
        b.box([px+.066,y+.043+sy*.5,pz],[.062,sy+.008,sz+.006],0xd3ae82);
        b.box([px-sx*.179,y+.041+sy*.51,pz-sz*.5-.01],[.131,.079,.016],paper);
      }
    }
  }
}
function chest(b,x,z,w,red=true) {
  const color=red?0xc04127:0x556270;
  b.box([x,.553,z],[w,.854,.633],color);
  b.box([x,.998,z],[w+.076,.074,.695],charcoal);
  for(let j=0;j<6;j++) {
    const y=.254+j*.121;
    b.box([x,y,z-.328],[w-.093,.111,.029],tint(color,.71));
    b.box([x,y+.038,z-.349],[w-.183,.017,.027],0xb0b6bd);
  }
  for(const s of sides)for(const t of sides) {
    const p=[x+s*(w*.5-.11),.088,z+t*.229];
    b.tube(sum(p,[0,0,-.038]),sum(p,[0,0,.038]),.079,charcoal,8);
  }
}
function shadeProps(batch) {
  // A soft ambient falloff under the mezzanine and at each floor junction.
  for(let i=0;i<batch.p.length;i+=3) {
    const y=batch.p[i+1],z=batch.p[i+2];
    const contact=.64+.36*clamp(y/.56,0,1);
    const shade=.84+.16*clamp((y-1.93)/1.13,0,1);
    const light=contact*shade*(z>7&&y<2.8?.92:1);
    batch.c[i]*=light;
    batch.c[i+1]*=light;
    batch.c[i+2]*=.23+.77*light;
  }
}
function bench(b,x,z,w,rand) {
  b.box([x,.937,z],[w,.099,.85],timber);
  b.box([x,.326,z],[w-.063,.068,.637],timber);
  for(const s of sides)for(const k of sides)b.box([x+s*(w*.5-.092),.465,z+k*.31],[.092,.93,.092],steel);
  b.box([x,1.679,z+.349],[w-.045,1.173,.097],0x80664b);
  for(let k=0;k<17;k++){
    const px=x-w*.5+.172+k*(w-.344)/16,y=1.905-rand()*.424;
    const size=.191+rand()*.361;
    if(k%3===0) {
      b.box([px,y,z+.278],[.052,size,.028],0x372c27);
      b.box([px,y+size*.5,z+.269],[.149,.069,.064],steel);
    }else{
      b.box([px,y,z+.279],[.033,size,.037],k%3===1?metalColor:charcoal,[0,0,rand()*.26-.13]);
      b.tube([px,y+size*.5,z+.242],[px,y+size*.5,z+.29],.038,0xb7babc,7);
    }
  }
  b.box([x+.702,1.127,z],[.612,.269,.353],0xc44922);
  b.box([x+.702,1.281,z],[.667,.056,.384],0xaa3620);
  b.box([x+.702,1.335,z],[.18,.053,.073],charcoal);
  for(let i=0;i<3;i++)b.tube([x-1.02+i*.152,.986,z-.093],[x-1.02+i*.152,1.21,z-.093],.065,i===1?rail:0x687948);
  b.tube([x,.025,z-.679],[x,.55,z-.679],.041,steel);
  b.tube([x,.028,z-.679],[x,.056,z-.679],.204,steel);
  b.tube([x,.54,z-.679],[x,.631,z-.679],.201,charcoal,14);
}
const metalColor=0xb0b0a9;
function tyres(b,x,z,n) {
  for(let i=0;i<n;i++){
    const y=.226*i+.014;
    b.tube([x,y,z],[x,y+.22,z],.348,0x232530,14);
    b.tube([x,y+.219,z],[x,y+.225,z],.237,0x101420,14);
    if(i===n-1){
      b.tube([x,y+.221,z],[x,y+.234,z],.196,steel,12);
      b.tube([x,y+.234,z],[x,y+.241,z],.154,charcoal,12);
    }
  }
}
function cone(b,x,z) {
  b.box([x,.029,z],[.352,.058,.352],charcoal);
  b.tube([x,.058,z],[x,.601,z],.139,rail,8,.039);
  b.tube([x,.308,z],[x,.422,z],.098,paper,8,.076);
}
function cans(b,x,z) {
  for(let i=0;i<3;i++) {
    const px=x+i*.291;
    b.box([px,.236,z],[.251,.461,.32],0x697548);
    b.box([px,.476,z],[.132,.071,.173],0x555f3d);
    b.box([px,.503,z-.092],[.052,.058,.074],charcoal);
  }
}
function lighting(scene,renderer) {
  const ambient=new T.HemisphereLight(0xfff6ea,0xc8d4f1,1.92);
  const key=new T.DirectionalLight(0xffe4b2,2.61);
  key.position.set(-5.9,7.9,-4.1);
  key.castShadow=true;
  const shadow=key.shadow;
  shadow.mapSize.set(1024,1024);
  Object.assign(shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:1,far:21});
  shadow.camera.updateProjectionMatrix();shadow.normalBias=.015;shadow.bias=-.00014;
  const rim=new T.DirectionalLight(0xb3d3ff,1.53);
  rim.position.set(5.25,3.93,4.13);
  scene.add(ambient,key,rim,key.target,rim.target);
  if(renderer.shadowMap.enabled)renderer.shadowMap.needsUpdate=true;
}
function banner(b,bottomLeft,bottomRight,h) {
  b.face([bottomLeft,bottomRight,sum(bottomRight,[0,h,0]),sum(bottomLeft,[0,h,0])],0xffffff,0,whiteUV);
}
function wallKit(b,lit,glass,sign) {
  const sideWindow=(s,z,y,w,h)=>{
    const x=s*10.79;
    const bottom=y-h*.5;
    const points=[[x,bottom,z-w*.5],[x,bottom,z+w*.5],[x,bottom+h,z+w*.5],[x,bottom+h,z-w*.5]];
    glass.face(points,0xffffff,-s,whiteUV);
    for(let i=0;i<=6;i++)b.box([x-s*.04,y,z-w*.5+w*i/6],[.092,h+.079,i%3?.058:.108],steel);
    for(let i=0;i<=3;i++)b.box([x-s*.052,bottom+h*i/3,z],[.115,.069,w+.088],steel);
    b.box([x-s*.091,bottom,z],[.255,.14,w+.263],0x968a7c);
  };
  const backWindow=(s,x,y,w,h)=>{
    const z=s*9.773;
    const bottom=y-h*.5;
    const points=[[x-w*.5,bottom,z],[x+w*.5,bottom,z],[x+w*.5,bottom+h,z],[x-w*.5,bottom+h,z]];
    glass.face(points,0xffffff,-3*s,whiteUV);
    for(let i=0;i<=5;i++)b.box([x-w*.5+w*i/5,y,z-s*.03],[i===0||i===5?.129:.068,h+.098,.092],steel);
    for(let i=0;i<=3;i++)b.box([x,bottom+h*i/3,z-s*.036],[w+.106,.074,.108],steel);
  };
  for(const s of sides) {
    b.box([s*11,3.718,0],[.249,7.436,20],wall);
    b.box([0,3.718,s*10],[22,7.436,.254],wall);
    b.box([s*10.857,.541,0],[.068,1.082,20],0x68747e);
    b.box([0,.541,s*9.851],[21.708,1.082,.069],0x68747e);
    b.box([s*10.856,1.197,0],[.068,.147,20],rail);
    b.box([0,1.197,s*9.85],[21.704,.147,.069],rail);
    for(let i=0;i<5;i++){
      const z=-9.52+4.76*i;
      b.box([s*10.621,3.621,z],[.315,7.24,.292],0x84634b);
      b.bar([s*10.523,5.463,z],[s*8.706,7.127,z],.204,0x84634b);
    }
    for(let i=0;i<4;i++) {
      const x=-8.91+i*5.94;
      b.box([x,3.616,s*9.566],[.313,7.218,.292],0x806048);
    }
    sideWindow(s,2.394,3.456,4.171,3.608);
    sideWindow(s,-2.394,3.456,4.171,3.608);
    sideWindow(s,7.101,4.283,4.058,2.815);
    backWindow(s,0,5.284,5.326,2.378);
    backWindow(s,-5.903,5.284,5.179,2.378);
    backWindow(s,5.903,5.284,5.179,2.378);
    // Flush cabinets next to the service doors.
    for(let j=0;j<5;j++){
      const z=-8.643+.676*j;
      b.box([s*10.263,1.181,z],[.72,2.329,.649],0xb85a33);
      b.box([s*9.89,1.11,z-.197],[.043,.254,.033],charcoal);
      for(let k=0;k<3;k++)b.box([s*9.894,2.167-k*.068,z],[.048,.022,.42],0x672f23);
    }
    // Two roller doors.
    const x=s*4.744;
    b.box([x,1.944,-9.248],[4.38,3.888,.092],0x797f82);
    for(let j=0;j<15;j++){
      const y=.149+j*.242;
      b.box([x,y,-9.157],[4.317,.221,.096],0x9b9e9b);
    }
    b.box([x,3.886,-9.051],[4.746,.35,.42],charcoal);
    for(const j of sides)b.box([x+2.221*j,1.896,-9.095],[.19,3.792,.36],steel);
    for(let j=0;j<4;j++){
      const px=x-1.544+1.035*j;
      b.box([px,2.333,-9.062],[.879,.431,.092],charcoal);
      lit.box([px,2.333,-9.014],[.788,.342,.038],0xd2e2eb);
    }
  }
  banner(sign,[-1.543,2.714,-9.26],[1.543,2.714,-9.26],.784);
  banner(sign,[-10.71,3.17,-4.973],[-10.71,3.17,-9.336],1.099);
  banner(sign,[10.71,3.17,-9.336],[10.71,3.17,-4.973],1.099);
  // Roof trusses and hanging fixtures.
  b.box([0,7.429,0],[22,.231,20],0x9c9288);
  for(let i=0;i<5;i++) {
    const z=-9.52+4.76*i;
    b.box([0,7.126,z],[21.12,.302,.238],0x776052);
    for(const s of sides) {
      b.box([s*5,6.704,z],[.052,.604,.052],charcoal);
      b.tube([s*5,6.36,z],[s*5,6.09,z],.129,steel,10,.432);
      lit.tube([s*5,6.105,z],[s*5,6.062,z],.385,0xfff7dc,10);
    }
  }
}
export function createWorkshop(scene,renderer) {
  const low=!renderer.shadowMap.enabled || renderer.capabilities.maxTextureSize<2048;
  const group=new T.Group();
  group.name='Service bay';
  const mat=new T.MeshLambertMaterial({vertexColors:true});
  const points=new Batch(),lit=new Batch(),glass=new Batch([0,0]),sign=new Batch([0,0]);
  const rand=random(8513);
  wallKit(points,lit,glass,sign);
  upperDeck(points,lit);
  shelf(points,-2.45,8.05,3.34,rand);shelf(points,5.84,8.121,3.56,rand);
  shelf(points,9.449,8.187,1.799,rand);bench(points,1.722,8.055,3.601,rand);
  chest(points,-3.441,6.431,1.445);
  chest(points,3.048,6.717,1.392,false);
  cans(points,-6.545,7.131);
  tyres(points,-5.433,6.947,3);
  tyres(points,7.69,6.51,5);
  cone(points,7.172,6.083);
  // Matching shelves against the opposite wall.
  const front=new Batch();
  shelf(front,0,8.231,3.939,rand);
  tyres(front,7.946,7.213,5);tyres(front,8.336,7.806,3);
  cone(front,7.12,6.702);cone(front,7.482,6.712);
  for(const s of sides) {
    const side=new Batch();
    chest(side,-2.798,8.63,1.878);
    chest(side,-4.727,8.63,1.731,false);
    bench(side,.42,8.727,3.605,rand);
    shelf(side,4.602,8.729,3.583,rand);
    tyres(side,2.713,8.116,4);tyres(side,3.501,8.05,6);tyres(side,4.247,8.269,3);
    cans(side,-1.731,8.292);cone(side,2.158,7.511);
    shadeProps(side);
    const mesh=side.attach(group,mat,false,false);
    mesh.rotation.y=s*Math.PI*.5;
  }
  shadeProps(front);shadeProps(points);
  front.attach(group,mat,false,false).rotation.y=Math.PI;
  points.attach(group,mat,false,false);
  lit.attach(group,new T.MeshBasicMaterial({vertexColors:true}),false,false);
  glass.attach(group,new T.MeshBasicMaterial({map:mountainView()}),false,false);
  sign.attach(group,new T.MeshBasicMaterial({map:teamBanner()}),false,false);
  const floor=new T.Mesh(
    new T.PlaneGeometry(22,22),
    new T.MeshPhongMaterial({map:floorTexture(low),specular:0x353335,shininess:43})
  );
  floor.rotation.x=-Math.PI*.5;floor.receiveShadow=true;
  group.add(floor);
  lighting(group,renderer);
  scene.add(group);
  return {dispose:()=>disposeTree(group)};
}
