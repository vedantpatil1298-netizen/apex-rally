import * as T from '../vendor/three.js';
import { cars, clamp } from './data.js';
import { Batch, canvasMap, along, sum, mix, tint, sides, tau, disposeTree } from './carGeometry.js';
import { paintCar, patches, plainUV, uv } from './carPaint.js';

// Metres. f and r are the ends of the shell, a and c the window sills.
// fa and rc specify the front and rear of each roof at gutter height.
const shells=[
  {f:-2.145,r:2.075,w:.875,rw:.678,h:1.442,a:-.824,c:1.48,fa:-.128,rc:.917,fh:.799,rh:.898,belt:.877,rad:.348,ax:-1.292},
  {f:-1.924,r:1.796,w:.821,rw:.694,h:1.478,a:-.768,c:1.659,fa:-.282,rc:1.232,fh:.798,rh:.893,belt:.851,rad:.326,ax:-1.204},
  {f:-2.189,r:2.136,w:.851,rw:.691,h:1.387,a:-.756,c:1.497,fa:-.242,rc:.848,fh:.777,rh:.846,belt:.822,rad:.342,ax:-1.323},
  {f:-2.107,r:1.937,w:.898,rw:.693,h:1.362,a:-.756,c:1.742,fa:-.113,rc:.884,fh:.822,rh:.922,belt:.861,rad:.352,ax:-1.263},
  {f:-2.293,r:2.282,w:.939,rw:.744,h:1.619,a:-.876,c:.806,fa:-.337,rc:.633,fh:.923,rh:.971,belt:.954,rad:.397,ax:-1.416},
  {f:-1.778,r:1.736,w:.793,rw:.679,h:1.499,a:-.884,c:1.618,fa:-.391,rc:1.356,fh:.783,rh:.886,belt:.84,rad:.309,ax:-1.089},
  {f:-2.282,r:2.144,w:.903,rw:.672,h:1.315,a:-.616,c:1.748,fa:-.033,rc:.701,fh:.787,rh:.845,belt:.861,rad:.34,ax:-1.358},
  {f:-2.165,r:2.065,w:.926,rw:.651,h:1.307,a:-.963,c:1.684,fa:-.248,rc:.587,fh:.696,rh:.867,belt:.846,rad:.33,ax:-1.305},
  {f:-2.292,r:2.267,w:.96,rw:.648,h:1.291,a:-1.038,c:1.894,fa:-.295,rc:.633,fh:.709,rh:.888,belt:.855,rad:.337,ax:-1.394}
];
// Spoke colour, count and width for each wheel design.
const wheels=[
  [0xf5b739,10,.032],[0xcaced9,7,.05],[0xf5b739,12,.028],[0xebe9df,5,.07],
  [0x858d9b,6,.066],[0xfeeed2,8,.049],[0xd2a14b,5,.069],[0x424b60,9,.04],
  [0xf4ba50,11,.031]
];
const black=0x111520, rubber=0x171921, metal=0xa7adbb, dark=0x272938, white=0xffffff;
const flipRect=p=>[p[1],p[0],p[3],p[2]];
const beltAt=(d,z)=>z<d.a ? mix(d.fh,d.belt,(z-d.f)/(d.a-d.f)) : mix(d.belt,d.rh,(z-d.a)/(d.r-d.a));
const half=(d,z)=>d.w-Math.max(0,.225-Math.min(z-d.f,d.r-z))*.29;
const sideUV=(d,z,y,s)=>uv(4+1016*(z-d.f)/(d.r-d.f),(s<0?244:476)-220*y);
const outline=(s,w,z,y)=>[s*w,y,z];

function panels(d) {
  const {body:b, trim:t, f,r,w,rad,id,paint,low,ax,rear}=d;
  const outer=rad+.106, inner=rad+.058, skirt=.159;
  // Inset dark underbody and the floor below the seats.
  t.box([0,.277,0],[w*1.53,.244,r-f-.255],black);
  t.box([0,.794,(d.c+d.a)*.5],[w*1.866,.121,d.c-d.a],black);
  for(const s of sides) {
    const panel=(pts,out=s)=>b.face(pts,white,out,pts.map(p=>sideUV(d,p[2],p[1],s)));
    const top=z=>outline(s,half(d,z),z,beltAt(d,z));
    const sidePoint=(z,y)=>{
      const dist=Math.min(Math.abs(z-ax),Math.abs(z-rear));
      const lip=dist<=outer+.0001?.065-dist*.025:0;
      return outline(s,half(d,z)+lip,z,y);
    };
    const points=[f,f+.216,ax-outer,ax+outer,ax+outer+.107,rear-outer-.107,rear-outer,rear+outer,r-.222,r];
    for(let i=0;i<points.length-1;i++) {
      if(i===2||i===6) continue;
      const z1=points[i],z2=points[i+1];
      const p1=sidePoint(z1,skirt),p2=sidePoint(z2,skirt);
      const m1=sidePoint(z1,rad),m2=sidePoint(z2,rad);
      panel([p1,p2,m2,m1]);
      panel([m1,m2,top(z2),top(z1)]);
    }
    for(const z0 of [ax,rear]) {
      const n=low?7:12;
      let prev=null;
      for(let i=-1;i<=n+1;i++) {
        const angle=Math.PI*clamp(i/n,0,1), sin=Math.sin(angle),cos=-Math.cos(angle);
        const ring=(radius,width)=>outline(s,width,z0+radius*cos,i<0||i>n?skirt:rad+radius*sin);
        const outerPoint=ring(outer,w+.065-Math.abs(cos*outer)*.025);
        const rim=ring(inner,w+.115),edge=ring(inner-.018,w+.115),back=ring(inner-.018,w-.164);
        if(prev) {
          const [outer0,rim0,edge0,back0]=prev;
          if(i>0&&i<=n)panel([outer0,outerPoint,top(outerPoint[2]),top(outer0[2])]);
          panel([outer0,rim0,rim,outerPoint],[s,sin,cos]);
          t.face([rim0,edge0,edge,rim],id===3?black:tint(paint,.4),s);
          t.face([edge0,back0,back,edge],black,[0,-sin,-cos]);
          t.tri(back0,[s*(w-.16),.247,z0],back,black,s);
        }
        prev=[outerPoint,rim,edge,back];
      }
      if(!low) {
        // Flexible mud flaps just aft of each wheel.
        t.box([s*(w-.038),.224,z0+inner+.016],[.28,.33,.027],id===3?0xcd301a:rubber,[-.075,0,0]);
      }
    }
    const sillLength=rear-ax-2*outer;
    const sillZ=(ax+rear)*.5;
    b.box([s*(w+.002),.189,sillZ],[.093,.083,sillLength+.04],id===2?dark:paint);
    t.box([s*(w+.009),.142,sillZ],[.102,.025,sillLength+.027],black);
    if(!low) {
      const seam=tint(paint,.19);
      for(const z of [ax+outer+.11, id===0?.173:.348,rear-outer-.109]) {
        if(id!==0&&z>.38)continue;
        t.box([s*(w+.001),.54,z],[.006,.62,.008],seam);
      }
      for(const z of (id===0?[.033,.605]:[.212])) {
        t.box([s*(w+.008),.758,z],[.021,.053,.153],black);
        t.box([s*(w+.024),.769,z],[.017,.019,.13],id===2?metal:dark);
      }
      t.bar([s*(w+.002),d.belt-.026,d.a],[s*(w+.002),d.rh-.026,r-.235],.008,tint(paint,.59));
      t.box([s*(w+.003),.251,sillZ],[.011,.007,sillLength-.18],tint(paint,.51));
    }
  }
  // Sculpt the hood and boot lid with two break lines above each fender.
  for(const front of [true,false]) {
    const end=front?f:r, innerZ=front?d.a:d.c;
    const shoulder=end+(front?.225:-.225);
    const sections=Math.abs(innerZ-end)>.26?[end,shoulder,innerZ]:[end,innerZ];
    for(const s of sides) {
      const ridge=z=>{
        const w2=half(d,z),y=beltAt(d,z);
        return [[0,y+.043,z],[s*w2*.64,y+.043,z],[s*w2*.79,y+.066,z],[s*w2*.945,y+.039,z],[s*w2,y,z]];
      };
      let last=ridge(end);
      for(let j=1;j<sections.length;j++){
        const next=ridge(sections[j]);
        for(let k=0;k<4;k++) b.face([last[k],last[k+1],next[k+1],next[k]],paint,2);
        if(!low)t.bar(last[2],next[2],.009,black);
        last=next;
      }
      const edge=ridge(end);
      for(let i=0;i<4;i++) b.face([edge[i],edge[i+1],[edge[i+1][0],beltAt(d,end)-.05,end],[edge[i][0],beltAt(d,end)-.05,end]],paint,front?-3:3);
    }
  }
}
// Continuous, bevelled valances wrap around the corners. Each section is
// [height, projection from the nose, extra half-width, finish on bottom].
function bumper(d,direction,rows) {
  const z=direction<0?d.f:d.r, w=half(d,z);
  const zIn=z-direction*.269;
  const b=d.body;
  for (const s of sides) {
    let last;
    for(const [y,depth,extra,col] of rows) {
      const row=[
        [0,y,z+direction*depth],
        [s*(w+extra-.044),y,z+direction*depth],
        [s*(w+extra+.034),y,z+direction*(depth-.054)],
        [s*(d.w+extra+.023),y,z-direction*.065],
        [s*(d.w+extra+.022),y,zIn]
      ];
      if(last) {
        for(let i=0;i<4;i++) {
          const pts=[last[i],last[i+1],row[i+1],row[i]];
          const out=i===0?3*direction:i===1?[s,0,direction]:s;
          const vinyl=d.id===0&&direction===-1&&i>=2&&col===d.paint;
          const tex=vinyl?pts.map(p=>sideUV(d,Math.max(z,p[2]),p[1],s)):null;
          b.face(pts,vinyl?white:col,out,tex);
        }
      }
      last=row;
    }
    const y=rows[0][0];
    b.face([...last,[0,last[0][1],zIn]],tint(d.paint,.7),2);
    b.face([[s*(w-.034),y,z+direction*.098],[s*(d.w+.025),y,zIn],[0,y,zIn],[0,y,z+direction*.098]],black,-2);
  }
}
function nose(d) {
  const {body:b,trim:t,lamps:l,paint,f,fh,id,low}=d;
  const w=half(d,f), z=f-.026;
  const front=(batch,x,y,z0,width,height,col,uvs)=>batch.face([
    [x+width/2,y-height/2,z0],[x-width/2,y-height/2,z0],[x-width/2,y+height/2,z0],[x+width/2,y+height/2,z0]
  ],col,-3,uvs);
  b.box([0,fh*.5+.079,f+.043],[w*2,fh-.158,.086],paint);
  const trim=id===2?dark:id===3||id===4||id>=7?black:paint;
  bumper(d,-1,[
    [.128,.163,.037,black],[.151,.163,.037,black],[.157,.151,.024,black],
    [.211,.141,.018,paint],[.236,.092,.008,tint(paint,.58)],
    [.484,.092,.008,trim],[.546,.092,.006,trim],[.593,.009,-.016,trim]
  ]);
  const y=fh-.075, bottom=f-.096;
  if(id>=4) {
    const height=id===6?.198:.224;
    front(t,0,y,z,w*2,height,black);
    front(b,0,y,z-.004,id===4?.93:.742,height-.031,white,patches.mesh);
    for(const s of sides) {
      if(id===4) {
        // Square lamps and amber markers in a deep grille.
        front(l,s*.651,y,z-.009,.298,.158,white,patches.head);
        t.box([s*.627,y,z-.017],[.021,.161,.023],dark);
        front(l,s*.706,.392,bottom,.203,.074,0xffa630);
        for(const offset of [.103,.314])front(l,s*offset,y+.071,z-.009,.068,.024,0xff9612);
      } else if(id===5) {
        const x=s*.546;
        t.tube([x,y,z+.056],[x,y,z-.012],.147,black,low?10:20);
        l.tube([x,y,z-.014],[x,y,z-.023],.117,0xffefcc,low?10:20);
        t.tube([x,y,z-.024],[x,y,z-.028],.081,dark,low?10:20);
        l.tube([x,y,z-.029],[x,y,z-.031],.044,white,10);
        front(t,x,.344,bottom,.21,.158,black);
        front(l,x,.338,bottom-.006,.168,.044,0xffc239);
      } else if(id===6) {
        front(l,s*.596,y,z-.009,.378,.09,white,patches.head);
        for(const x of [.51,.557,.604])t.box([s*x,y,z-.016],[.016,.114,.011],black);
        front(l,s*.62,.31,bottom,.301,.041,0xffb430);
        t.bar([s*.378,y-.093,z-.009],[s*.433,y+.094,z-.009],.02,metal);
      } else if(id===7) {
        // Arrow's split running lights continue down the air intakes.
        front(b,s*.592,.377,bottom,.414,.23,white,patches.mesh);
        l.bar([s*.391,y-.026,z-.012],[s*.801,y+.054,z-.012],.039,0xecfff9);
        l.bar([s*.801,y+.054,z-.012],[s*.634,.302,bottom-.018],.033,0xecfff9);
        b.bar([s*.407,.21,f-.148],[s*.861,.177,f-.148],.032,paint);
      } else {
        // Three staggered projector blades and a low, swept splitter.
        front(b,s*.611,.36,bottom,.469,.263,white,patches.mesh);
        for(let i=0;i<3;i++){
          const x=.407+.142*i;
          l.bar([s*x,y-.048,z-.013],[s*(x+.122),y+.018+i*.024,z-.013],.041,0xe6ecff);
        }
        b.bar([s*.387,y-.075,z-.015],[s*.805,y-.042,z-.015],.021,d.stripe);
        b.bar([s*.393,.21,f-.155],[s*.913,.168,f-.15],.026,d.stripe);
        b.bar([s*.409,.224,f-.138],[s*.596,.484,bottom-.016],.031,d.stripe);
      }
    }
  } else if(id===0||id===3) {
    const a=id===0?.367:.285;
    const pts=[[a-.041,y-.078,z],[-a+.041,y-.078,z],[-a,y+.089,z],[a,y+.089,z]];
    b.face(pts,white,-3,patches.mesh);
    if(!low)for(let j=0;j<4;j++)t.bar(pts[j],pts[(j+1)%4],.018,tint(paint,.29));
    for(const s of sides) {
      const inner=a+.03, outer=w-.019;
      const corners=[
        [s*inner,y-.087,z],[s*outer,y-.066,z],[s*(outer-.021),y+.082,z],[s*(inner+.049),y+.094,z]
      ];
      t.face(corners,black,-3);
      const center=[s*(inner+outer)/2,y,z];
      const lens=corners.map(p=>sum(along(p,center,.102),[0,0,-.004]));
      l.face(lens,white,-3,patches.head);
      if(id===3&&!low) t.box([s*(inner+outer)/2,y-.004,z-.005],[.015,.16,.012],black);
      const fogX=s*.492;
      front(b,fogX,.36,bottom,.235,.228,0x121823);
      front(b,s*.699,.36,bottom,.119,.227,white,patches.mesh);
      if(id===0) {
        if(!low)t.tube([fogX,.351,bottom],[fogX,.351,bottom-.009],.095,metal,14);
        const center=[fogX,.351,bottom-.011];
        const n=low?8:16;
        for(let j=0;j<n;j++) {
          const f=i=>[Math.cos(tau*i/n),Math.sin(tau*i/n)];
          const unit=f(j),next=f(j+1);
          const p=([x,y])=>[fogX+x*.086,.351+y*.086,center[2]],tex=([x,y])=>uv(912+100*x,808+100*y);
          l.tri(center,p(unit),p(next),white,-3,uv(912,808),tex(unit),tex(next));
        }
        b.face([[s*.563,.157,f-.155],[s*.683,.157,f-.155],[s*.78,.211,f-.145],[s*.707,.211,f-.145]],d.stripe,-3);
        b.face([[s*.707,.211,f-.145],[s*.78,.211,f-.145],[s*.823,.275,f-.091],[s*.769,.239,f-.098]],d.stripe,-3);
        if(!low) {
          t.box([s*.624,.363,bottom-.003],[.013,.226,.012],tint(paint,1.38));
          t.box([s*.487,.477,bottom-.003],[.235,.012,.009],tint(paint,.47));
        }
      }
    }
  } else {
    // Twin round lenses set into the hatch and coupé's full-width grille.
    front(t,0,y,z,w*2,.222,black);
    front(b,0,y,z-.004,.699,.185,white,patches.mesh);
    for(const s of sides) {
      for(const x of [.47,.681]){
        const center=[s*x,y,z-.024],radius=x>.5?.091:.083;
        if(!low)t.tube([s*x,y,z-.001],[s*x,y,z-.013],radius+.009,metal,16);
        for(let i=0;i<14;i++){
          const p=j=>[s*x+radius*Math.cos(j*tau/14),y+radius*Math.sin(j*tau/14),z-.024];
          const tex=j=>uv(499+141*Math.cos(j*tau/14),763+55*Math.sin(j*tau/14));
          l.tri(center,p(i),p(i+1),white,-3,uv(499,763),tex(i),tex(i+1));
        }
      }
      front(t,s*.568,.406,bottom,.349,.123,black);
      front(l,s*.563,.414,bottom-.004,.269,.078,id===1?0xffbd42:0xffecd5);
      front(t,s*.673,.516,bottom,.162,.04,0xe25c0d);
    }
    t.box([0,.558,z-.047],[w*2+.077,.046,.128],id===1?rubber:metal);
  }
  front(b,0,.359,bottom,.677,.221,white,patches.mesh);
  front(t,0,.509,bottom,.438,.04,black);
  if(!low){
    t.box([-.354,.162,bottom-.073],[.041,.151,.032],0xd73619,[.186,0,.07]);
    t.box([-.357,.111,bottom-.096],[.018,.025,.005],black);
    for(const s of sides) {
      const bolt=[s*.707,fh+.056,f+.177];
      t.tube(bolt,sum(bolt,[0,.018,0]),.018,metal);
    }
  }
}
function rallyPack(d) {
  const {body:b,trim:t,lamps:l,id,f,paint,stripe,low}=d;
  const y0=beltAt(d,f)+.047, y1=beltAt(d,d.a)+.047;
  const stripeHood=(x0,x1,col)=>b.face([[x0,y0,f],[x1,y0,f],[x1,y1,d.a],[x0,y1,d.a]],col,2);
  if(id===1){
    // A homologation stripe and a narrow secondary pinstripe.
    stripeHood(-.158,.158,stripe);
    for(const s of sides)stripeHood(s*.186,s*.208,black);
    b.box([0,.756,f-.043],[.126,.093,.013],paint);
    t.box([0,.752,f-.052],[.084,.014,.008],metal);
    for(const s of sides) t.box([s*.302,.726,f-.044],[.076,.034,.015],stripe);
  }
  if(id===2) {
    const y=d.fh-.075;
    const p=(x,dy)=>[x,y+dy,f-.044];
    for(const s of sides) {
      t.bar(p(s*.329,-.078),p(s*.363,.075),.016,metal);
      t.bar(p(s*.365,.083),p(0,.083),.014,metal);
      t.bar(p(s*.33,-.084),p(0,-.084),.014,metal);
      b.box([s*.543,.298,f-.096],[.338,.041,.014],stripe);
      if(!low)for(let j=0;j<6;j++){
        const x=s*(.035+j*.052);
        t.bar(p(x,-.081),p(x,.081),.013,0x494c56);
      }
    }
    t.bar(p(0,-.081),p(0,.082),.021,metal);
    b.box([0,y,f-.052],[.126,.062,.015],stripe);
    if(!low)for(let j=0;j<6;j++)t.box([0,y1+.001-j*.001,d.a-.059-j*.019],[.44,.011,.011],black);
  }
  if(id===3) {
    // Four night-stage light pods mounted to a protective rail.
    t.box([0,.587,f-.153],[1.044,.052,.091],dark);
    t.box([0,.489,f-.106],[1.079,.027,.022],0xe95320);
    for(const s of sides) {
      t.bar([s*.397,.569,f-.024],[s*.394,.595,f-.173],.045,metal);
      for(const x of [s*.136,s*.408]) {
        const n=low?7:14, y=.712;
        t.tube([x,y,f-.063],[x,y,f-.217],.085,0x191b23,n,.134);
        if(!low)t.tube([x,y,f-.218],[x,y,f-.239],.128,metal,n);
        const z=f-.241;
        const p=j=>[x+.117*Math.cos(tau*j/n),y+.117*Math.sin(tau*j/n),z];
        const tex=j=>uv(501+111*Math.cos(tau*j/n),759+54*Math.sin(tau*j/n));
        for(let i=0;i<n;i++)l.tri([x,y,z],p(i),p(i+1),white,-3,uv(501,759),tex(i),tex(i+1));
      }
      stripeHood(s*.429,s*.449,0xd93723);
      if(!low)for(let j=0;j<4;j++) {
        const k=.22+j*.167;
        const p=along([0,beltAt(d,d.c)+.048,d.c],[0,d.h-.021,d.rc],k);
        t.box([s*.358,p[1]+.008,p[2]+.026],[.509,.027,.079],black,[.093,0,0]);
      }
    }
  }
  if(id===4) {
    // Tubular brush guard and roof light bar for the pickup.
    const guardZ=f-.205;
    for(const s of sides) {
      stripeHood(s*.133,s*.207,stripe);
      t.tube([s*.39,.166,guardZ],[s*.506,.65,guardZ],.036,dark);
      t.tube([s*.506,.65,guardZ],[s*.506,.65,f],.03,dark);
      t.tube([s*.397,.211,guardZ],[s*.867,.211,f-.086],.032,dark);
      t.box([s*.451,d.h+.068,d.fa+.091],[.091,.114,.065],black);
    }
    t.tube([-.506,.65,guardZ],[.506,.65,guardZ],.036,dark);
    t.box([0,d.h+.141,d.fa+.08],[1.19,.127,.136],black);
    for(let i=-3;i<=3;i++)l.box([i*.165,d.h+.14,d.fa+.006],[.14,.071,.019],0xffda85);
  }
  if(id===5) {
    stripeHood(-.231,-.072,stripe);
    stripeHood(-.045,.016,white);
    for(const s of sides)b.box([s*.562,.19,f-.144],[.314,.041,.012],stripe);
  }
  if(id===6) {
    for(const s of sides) {
      stripeHood(s*.034,s*.276,stripe);
      stripeHood(s*.303,s*.323,white);
      b.box([s*.155,.232,f-.124],[.242,.153,.024],stripe,[.31,0,0]);
    }
  }
  if(id===7) {
    stripeHood(-.155,.155,stripe);
    for(const s of sides){
      stripeHood(s*.18,s*.204,white);
      // Fins direct air above the front wheel arches.
      for(let i=0;i<2;i++) {
        const y=.267+i*.121;
        t.bar([s*.73,y,f-.109],[s*(d.w+.086),y+.041,f+.13],.028,black,.105);
      }
    }
  }
  if(id===8){
    // A double chevron down the swept nose, with matching intake trim.
    for(const s of sides){
      const shoulder=[s*.348,y1,d.a];
      b.face([[s*.014,y0,f], [s*.108,y0,f], [s*.368,y1,d.a],shoulder],stripe,2);
      b.face([[s*.138,y0,f],[s*.217,y0,f],[s*.46,y1,d.a],[s*.391,y1,d.a]],0x8844eb,2);
      t.bar([s*.956,.196,-.783],[s*.97,.242,.679],.043,black,.119);
      b.bar([s*1.018,.196,-.783],[s*1.032,.242,.679],.019,stripe);
      // Swept rear intake pods ahead of the rear tyres.
      const points=[[s*.954,.268,.522],[s*1.014,.31,.68],[s*1.014,.797,.738],[s*.954,.849,.576]];
      t.face(points,black,s);
      b.bar(points[0],points[1],.014,stripe);
      b.bar(points[1],points[2],.023,stripe);
      b.bar(points[2],points[3],.014,stripe);
    }
    scoop(b,t,paint,.363,d.h+.046,d.fa+.09,.25,.089);
  }
}
function tail(d) {
  const {body:b,trim:t,brakes,paint,r,rh,id,low}=d;
  const w=half(d,r), z=r+.022;
  const rear=(batch,x,y,z0,width,height,col,uvs)=>batch.face([
    [x-width/2,y-height/2,z0],[x+width/2,y-height/2,z0],[x+width/2,y+height/2,z0],[x-width/2,y+height/2,z0]
  ],col,3,uvs);
  b.box([0,rh*.5+.079,r-.043],[w*2,rh-.158,.086],paint);
  bumper(d,1,[
    [.165,.085,.014,black],[.212,.096,.023,black],
    [.288,.096,.019,id===3?black:tint(paint,.72)],
    [.535,.096,.011,id===2?dark:paint],[.586,.022,-.014,id===2?dark:paint]
  ]);
  const lensY=rh-.089,width=w-.381;
  for(const s of sides) {
    const x=s*(w-.5*width-.019);
    rear(t,x,lensY,z,width+.033,.197,black);
    if(id<6) rear(b,x,lensY,z+.003,width,.169,white,s===1?patches.tail:flipRect(patches.tail));
    if(id===3) {
      for(const off of [-.098,.098]){
        t.tube([x+off,lensY,z+.004],[x+off,lensY,z+.021],.078,black,14);
        brakes.tube([x+off,lensY,z+.022],[x+off,lensY,z+.029],.062,white,14);
      }
    } else if(id===6) {
      for(const offset of [-.144,0,.144]){
        brakes.bar([x+offset-s*.032,lensY-.079,z+.01],[x+offset+s*.032,lensY+.079,z+.01],.057,white,.022);
      }
    } else if(id===7) {
      brakes.bar([s*.356,lensY+.058,z+.015],[s*.811,lensY+.058,z+.015],.032,white);
      brakes.bar([s*.48,lensY-.069,z+.015],[s*.811,lensY+.058,z+.015],.037,white);
    } else if(id===8) {
      for(const offset of [-.119,.119]){
        const point=[x+offset,lensY,z];
        brakes.tube(sum(point,[0,0,.008]),sum(point,[0,0,.023]),.083,white,12);
        t.tube(sum(point,[0,0,.026]),sum(point,[0,0,.032]),.053,black,12);
      }
      b.bar([s*.471,.288,z+.085],[s*.814,.247,z+.079],.023,d.stripe);
      b.bar([s*.817,.241,z+.079],[s*.854,.502,z+.046],.023,d.stripe);
    } else {
      rear(brakes,x,lensY-.038,z+.006,width-.03,.04,white);
      rear(brakes,x,lensY+.027,z+.006,width*.415,.055,white);
    }
    rear(t,s*.653,.423,z+.081,.26,.071,black);
    rear(brakes,s*.653,.423,z+.082,.23,.039,0xcaa7a8);
    if(!low) {
      const x0=s*(w+.003), x1=s*(d.w+.004);
      t.face([[x0,lensY-.073,r],[x1,lensY-.067,r-.232],[x1,lensY+.076,r-.232],[x0,lensY+.084,r]],0xaf1018,s);
      t.box([s*.294,.67,z-.003],[.046,.095,.037],metal);
    }
  }
  rear(t,0,lensY,z,.722,.184,id===1?black:tint(paint,.57));
  rear(b,0,lensY+.017,z+.004,.459,.069,white,patches.name);
  rear(t,0,.434,z+.079,.531,.172,black);
  rear(b,0,.434,z+.084,.482,.133,white,patches.plate);
  rear(t,0,.242,z+.078,1.035,.128,black);
  for(const x of [-.428,.428,-.192,.192]) t.box([x,.213,z+.079],[.035,.149,.066],dark,[.203,0,0]);
  const pipes = id===3?[.5,.637]:id===6?[-.64,.64]:id===7?[-.081,.081]:id===8?[-.152,0,.152]:[-.571];
  for(const x of pipes) {
    t.tube([x,.212,r+.01],[x,.212,r+.164],.07,metal,low?8:16);
    t.tube([x,.212,r+.158],[x,.212,r+.167],.057,black,low?8:16);
  }
}

function pickupBed(d){
  const {trim:t,body:b,c,r,h,rh,rc,low,paint}=d;
  const floor=rh+.058,center=(c+r)/2;
  t.box([0,floor,center],[1.535,.031,r-c-.042],rubber);
  for(const s of sides){
    t.box([s*.773,floor+.027,center],[.066,.092,r-c],black);
    t.tube([s*.672,floor,rc+.261],[s*.648,h,rc+.104],.039,dark);
    t.tube([s*.648,h,rc+.104],[s*.711,floor+.039,r-.31],.039,dark);
    if(!low)t.tube([s*.69,floor+.015,rc+.268],[-s*.648,h,rc+.104],.02,metal);
  }
  t.tube([-.648,h,rc+.104],[.648,h,rc+.104],.039,dark);
  // A full-size spare strapped flat under the roll hoop.
  const z=center+.036;
  const n=low?10:20;
  t.tube([0,floor,z],[0,floor+.21,z],d.rad,rubber,n);
  t.tube([0,floor+.211,z],[0,floor+.23,z],d.rad*.6,metal,n);
  t.tube([0,floor+.231,z],[0,floor+.246,z],d.rad*.42,dark,n);
  for(const s of sides){
    b.bar([s*.469,floor,z],[s*.345,floor+.255,z],.045,paint);
    b.bar([0,floor,z+s*.486],[0,floor+.255,z+s*.346],.045,paint);
  }
  b.bar([-.345,floor+.255,z],[.345,floor+.255,z],.044,paint);
  b.bar([0,floor+.258,z-.345],[0,floor+.258,z+.345],.044,paint);
}

function wings(d) {
  const {body:b,trim:t,paint,id,r,h,rc,rh,low}=d;
  if(id===4)return pickupBed(d);
  if(id===5) {
    t.box([0,h+.045,rc+.115],[1.481,.051,.281],black,[-.116,0,0]);
    b.box([0,h+.094,rc+.232],[1.499,.037,.155],d.stripe,[-.235,0,0]);
    for(const s of sides)b.box([s*.725,h+.04,rc+.194],[.043,.181,.284],paint,[-.162,0,0]);
    d.brakes.box([0,h+.021,rc+.259],[.424,.021,.014],white);
    return;
  }
  if(id===6){
    t.box([0,rh+.078,r-.073],[1.726,.061,.243],black,[-.261,0,0]);
    b.box([0,rh+.132,r+.035],[1.725,.038,.04],d.stripe);
    return;
  }
  if(id===7){
    const height=h+.129;
    t.box([0,height,r-.061],[1.982,.052,.326],black,[-.134,0,0]);
    d.brakes.box([0,height+.023,r+.109],[1.831,.024,.015],white);
    for(const s of sides){
      t.bar([s*.527,rh+.036,r-.235],[s*.694,height,r-.106],.056,black,.131);
      b.box([s*.971,height-.042,r-.069],[.038,.231,.392],paint,[-.16,0,0]);
      t.bar([s*.189,h-.016,rc],[s*.693,rh+.079,r-.211],.066,black);
    }
    return;
  }
  if(id===8){
    // Double-deck aerofoil and a fin joining the roof to the engine cover.
    const top=h+.058;
    t.box([0,top,r-.054],[2.089,.052,.263],black,[-.143,0,0]);
    b.box([0,top+.019,r+.083],[2.081,.024,.026],d.stripe);
    t.box([0,top-.116,r-.124],[1.859,.043,.31],black,[-.112,0,0]);
    d.brakes.box([0,top-.102,r+.035],[1.823,.019,.018],white);
    for(const s of sides){
      t.bar([s*.385,rh+.039,r-.177],[s*.589,top,r-.107],.054,dark,.131);
      b.box([s*1.018,top-.068,r-.058],[.047,.247,.378],d.stripe,[-.157,0,0]);
      b.box([s*1.044,top-.067,r-.048],[.012,.133,.291],paint,[-.157,0,0]);
      b.face([[s*.026,h-.023,rc],[s*.026,h+.067,rc+.247],[s*.026,rh+.132,r-.12],[s*.026,rh+.059,d.c]],paint,s);
    }
    b.bar([0,h+.059,rc+.238],[0,rh+.122,r-.12],.057,d.stripe,.019);
    return;
  }
  if(id===1) {
    b.box([0,h+.006,rc+.117],[1.456,.085,.312],paint,[-.098,0,0]);
    t.box([0,h+.032,rc+.255],[1.431,.049,.044],black);
    return;
  }
  const wingY=[1.205,0,1.009,1.351][id], w=id===3?.947:id===0?.809:.779;
  const depth=id===3?.394:id===0?.207:.14, z=r-(id===3?.01:.098);
  const color=id===3?black:paint;
  b.box([0,wingY,z],[2*w,.061,depth],color,[-.121,0,0]);
  t.box([0,wingY+.007,z+depth*.5],[2*w,.026,.018],black);
  if(id===0) {
    t.box([0,wingY-.027,z+depth*.5],[.583,.034,.021],black);
    d.brakes.box([0,wingY-.025,z+depth*.5+.011],[.55,.019,.008],white);
  }
  for(const s of sides) {
    if(id===3) {
      b.bar([s*.682,rh+.012,r-.11],[s*.858,wingY,r],.064,black,.189);
      b.box([s*w,wingY-.031,z],[.046,.242,.442],paint,[-.125,0,0]);
      t.bar([s*.84,rh-.085,r-.246],[s*.936,wingY-.062,r+.155],.035,black);
    } else {
      const x=s*(id===0?.679:.579);
      b.bar([x,rh+.033,z-.067],[x+s*.064,wingY,z+.009],.082,color,id===2?.105:.168);
      if(!low&&id===0)b.box([s*w,wingY-.025,z],[.039,.118,depth+.014],color,[-.131,0,0]);
    }
  }
  if(id===3)t.box([0,wingY-.149,z-.08],[1.719,.047,.216],black,[-.112,0,0]);
}
function scoop(b,t,color,width,y,z,depth,height) {
  const half=width*.5;
  const ring=(y,z,w)=>[[-w,y,z],[w,y,z]];
  const [a,b0]=ring(y,z,half);
  const [c,d]=ring(y+height,z+.05,half*.854);
  const [e,f]=ring(y+.031,z+depth,half*.791);
  const [g,h]=ring(y-.049,z+depth,half*.798);
  b.face([c,d,f,e],color,2);
  b.face([a,c,e,g],color,-1);
  b.face([b0,d,f,h],color,1);
  b.face([g,e,f,h],color,3);
  b.face([a,b0,d,c],color,-3);
  t.face([[-half*.907,y+.009,z-.002],[half*.907,y+.009,z-.002],[half*.813,y+height-.014,z+.042],[-half*.813,y+height-.014,z+.042]],black,-3);
}
function bonnet(d) {
  const {body:b,trim:t,id,f,fa,h,paint,low}=d;
  const z=id===0?-1.561:id===3?-1.782:f+.423;
  if(id===0||id===3) {
    scoop(b,t,id===3?black:paint,.646,beltAt(d,z)+.041,z,.541,.136);
    scoop(b,t,paint,.424,h+.048,fa+.061,.294,.073);
  }
  if(id===5||id===7)scoop(b,t,black,.389,h+.046,fa+.079,.263,.092);
  if(id===6)scoop(b,t,black,.48,beltAt(d,z)+.041,z,.713,.089);
  for(const s of sides) {
    const x=s*(id===0?.445:.401);
    const n=id===1?5:8;
    if(id===2 || id===4 || id===5)continue;
    const height=z0=>beltAt(d,z0)+.046;
    const a=z-.164,c=z+.139;
    b.face([[x-.085,height(a),a],[x+.085,height(a),a],[x+.085,height(c),c],[x-.085,height(c),c]],black,2);
    if(!low)for(let j=0;j<n;j++) {
      const z0=mix(a,c,(j+.5)/n);
      t.box([x,height(z0)+.004,z0],[.151,.009,(c-a)/n*.526],0x373a49,[-.25,0,0]);
    }
  }
}

function cockpit(d) {
  const {trim:t,low,paint,id,fa,h}=d;
  // A dark dashboard and parcel shelf also occlude the wheel wells.
  t.box([0,.835,d.a+.146],[1.487,.141,.27],dark);
  t.box([0,.844,d.c-.217],[1.456,.123,.392],dark);
  if(low)return;
  for(const s of sides) {
    const x=s*.362;
    t.box([x,.934,.496],[.412,.619,.17],black,[-.115,0,0]);
    t.box([x,1.155,.491],[.323,.194,.149],dark,[-.13,0,0]);
    t.bar([x-s*.181,.894,.398],[x-s*.163,1.209,.436],.044,paint);
    // Two helmeted occupants with dark wraparound visors and harnesses.
    const hz=.203, hy=1.103+(h-1.4)*.125;
    t.box([x,.871,hz+.006],[.39,.306,.279],dark);
    for(const j of sides) t.bar([x+j*.108,.995,hz-.117],[x+j*.068,.83,hz-.146],.041,0xffca17);
    const shell=s<0?0xf2f4fc:0xbac4de;
    const ring=[[.96,.104],[.988,.149],[1.157,.151],[1.208,.122],[1.237,.064],[1.248,.003]];
    for(let i=1;i<ring.length;i++) {
      const [y0,r0]=ring[i-1],[y1,r1]=ring[i];
      t.tube([x,y0+hy-1.103,hz],[x,y1+hy-1.103,hz],r0,shell,12,r1,false);
    }
    t.tube([x,hy-.021,hz-.041],[x,hy+.06,hz-.041],.147,0x0d1321,12,.146);
    t.tube([x,hy+.06,hz-.039],[x,hy+.073,hz-.039],.146,paint,12,.143,false);
    t.box([x,hy-.065,hz-.131],[.209,.066,.133],shell);
    for(const k of sides){
      const elbow=[x+k*.215,.859,-.009];
      const hand=s<0 ? [x+k*.126,1.007,-.225] : [x+k*.097,.953,-.177];
      t.tube([x+k*.149,.926,.127],elbow,.056,dark,7,.048);
      t.tube(elbow,hand,.048,paint,7,.037);
      t.box(hand,[.081,.083,.093],s<0?0xe6dfce:dark);
    }
    if(s>0)t.box([x,.966,-.226],[.271,.021,.247],0xefece6,[.463,0,0]);
    const cage=id===3?0xefa00c:metal;
    t.tube([s*.645,.779,.678],[s*.579,h-.036,.518],.028,cage);
    t.tube([s*.646,.788,d.c-.102],[-s*.562,h-.018,.581],.03,cage);
    t.tube([s*.601,h-.038,.512],[s*.578,h-.039,fa+.098],.026,cage);
  }
  t.tube([-.592,h-.055,.498],[.592,h-.055,.498],.024,metal);
  t.box([0,h-.133,fa+.017],[.202,.049,.053],black);
  t.bar([0,h-.125,fa],[0,h-.024,fa+.041],.015,black);
  t.tube([-.362,.882,-.434],[-.362,.937,-.206],.042,black);
  for(let i=0;i<9;i++) {
    const p=j=>[-.362+.143*Math.cos(j*Math.PI/8),.937+.143*Math.sin(j*Math.PI/8),-.206-.042*Math.sin(j*Math.PI/8)];
    t.bar(p(i),p(i+1),.024,black);
  }
}
function cabin(d) {
  const {w,rw,a,c,h,fa,rc,body:b,trim:t,glass:g,id,paint,low}=d;
  const yRoof=h-.021;
  const w0=w-.054;
  const wa=s=>[s*w0,d.belt+.051,a];
  const wc=s=>[s*w0,beltAt(d,c)+.048,c];
  const ra=s=>[s*rw,yRoof,fa];
  const rc0=s=>[s*rw,yRoof,rc];
  // Angled glass framed with a weather seal, A pillars and black gutters.
  for(const s of sides) {
    const front=wa(s),back=wc(s),rf=ra(s),rr=rc0(s);
    const base1=[s*w,d.belt,a],base2=[s*w,beltAt(d,c),c];
    b.face([base1,base2,back,front],paint,[s,1,0]);
    t.bar(front,back,.025,black);
    b.bar(front,rf,.065,paint);
    t.bar(sum(front,[-s*.024,0,.019]),sum(rf,[-s*.025,0,.014]),.062,black);
    const bZ=id===0?.178:id===1?.318:.279;
    const p0=along(front,back,(bZ-a)/(c-a)),p1=along(rf,rr,(bZ+.095-fa)/(rc-fa));
    const p2=along(back,front,id===1?.044:.087),p3=along(rr,rf,id===1?.081:.136);
    g.face([front,p0,p1,rf],white,s);
    g.face([p0,p2,p3,p1],white,s);
    b.face([p2,back,rr,p3],paint,s);
    t.bar(p0,p1,.055,black);
    t.bar(p2,p3,.04,black);
    b.bar(back,rr,.055,paint);
    b.bar(rf,rr,.043,paint);
    t.bar(sum(rf,[-s*.011,-.022,0]),sum(rr,[-s*.011,-.022,0]),.029,black);
    // Short stalks and body-coloured mirrors.
    const m=along(front,back,.081);
    t.bar(m,[s*(w+.072),m[1]+.078,m[2]],.042,black);
    b.box([s*(w+.102),m[1]+.102,m[2]],[.198,.094,.12],id===2?black:paint,[0,-s*.172,0]);
    if(!low)t.box([s*(w+.102),m[1]+.053,m[2]],[.197,.021,.123],black,[0,-s*.172,0]);
    t.box([s*(w+.1),m[1]+.102,m[2]+.063],[.168,.079,.008],metal,[0,-s*.172,0]);
  }
  for(const s of sides) {
    const base=s<0?wa:wc,top=s<0?ra:rc0;
    g.face([base(-1),base(1),top(1),top(-1)],white,3*s);
    t.bar(base(-1),base(1),.034,black);
    t.bar(top(-1),top(1),.038,black);
    b.face([sum(base(-1),[0,-.047,0]),sum(base(1),[0,-.047,0]),base(1),base(-1)],paint,3*s);
    if(!low&&s===-1) for(const v of [.025,.512]) {
      const p=along(base(-1),base(1),v),q=along(base(-1),base(1),v+.377);
      t.bar(sum(p,[0,.039,.014]),sum(q,[0,.023,.002]),.016,black);
    }
  }
  const corners=[ra(-1),ra(1),rc0(1),rc0(-1)];
  const crown=[[-rw+.11,h+.051,fa+.087],[rw-.11,h+.051,fa+.087],[rw-.11,h+.051,rc-.087],[-rw+.11,h+.051,rc-.087]];
  const roof=id===5?white:id===7?black:paint;
  for(let j=0;j<4;j++) b.face([corners[j],corners[(j+1)%4],crown[(j+1)%4],crown[j]],roof,2);
  b.face(crown,roof,2);
  const size=id===1?.818:.549,z=rc-.098;
  b.face([[-size*.5,h+.053,z],[size*.5,h+.053,z],[size*.5,h+.053,z-size],[-size*.5,h+.053,z-size]],white,2,patches.roof);
  if(!low){
    t.tube([-.454,h+.043,rc-.118],[-.455,h+.403,rc-.014],.008,black,5,.004);
    t.tube([-.454,h+.042,rc-.116],[-.455,h+.084,rc-.11],.024,black,7,.012);
  }
  cockpit(d);
}

// Wheel geometry is shared by all four corners, including the raised tread
// shoulders, brake discs, forged spokes and hub details.
function wheelGeometry(d) {
  const w=new Batch(), n=24, r=d.rad;
  const point=(x,r,angle)=>[x,r*Math.cos(angle),r*Math.sin(angle)];
  const strip=(x0,r0,x1,r1,col,out)=> {
    for(let i=0;i<n;i++) {
      const a=tau*i/n, b=tau*(i+1)/n;
      w.face([point(x0,r0,a),point(x0,r0,b),point(x1,r1,b),point(x1,r1,a)],col,out||[0,Math.cos(a),Math.sin(a)]);
    }
  };
  strip(-.115,r-.026,-.085,r,0x252731);
  strip(-.085,r,.086,r,0x1c1e24);
  strip(.086,r,.124,r-.028,0x212228);
  strip(.124,r-.028,.124,r*.699,rubber,1);
  w.tube([-.117,0,0],[.063,0,0],r*.858,0x20202a,n);
  const [rim,spokes,spokeWidth]=wheels[d.id];
  strip(.124,r*.699,.129,r*.652,rim,1);
  strip(.129,r*.652,.061,r*.649,tint(rim,.47),1);
  {
    for(let i=0;i<n;i++) {
      const a=i*tau/n;
      for(const s of sides) {
        const c=s*.081;
        const f=(x,k,angle)=>point(x,r+k,angle);
        w.face([f(c,-.001,a),f(c,.001,a+.093),f(.015*s,.002,a+.17),f(.015*s,.002,a+.094)],0x303138,[0,Math.cos(a),Math.sin(a)]);
        w.face([f(c,.001,a),f(c,.001,a+.093),f(.123*s,-.022,a+.095),f(.123*s,-.022,a)],0x303138,[0,Math.cos(a),Math.sin(a)]);
      }
    }
    strip(.126,r*.909,.126,r*.899,0x36353a,1);
    strip(.126,r*.771,.126,r*.757,0x303235,1);
    w.tube([.064,0,0],[.076,0,0],r*.54,0x6d717c,16);
    w.box([.084,-.032,.147],[.035,.16,.067],0xc32e20,[.22,0,0]);
  }
  for(let i=0;i<spokes;i++) {
    const a=i*tau/spokes, twist=d.id===3?.263:.043;
    const p=point(.101,.034,a),q=point(.115,r*.669,a+twist);
    w.bar(p,q,spokeWidth,rim,.031);
  }
  w.tube([.084,0,0],[.132,0,0],.071,rim,10,.06);
  w.tube([.129,0,0],[.135,0,0],.032,black,8);
  for(let i=0;i<5;i++)w.tube(point(.131,.046,i*tau/5),point(.14,.046,i*tau/5),.008,metal,5);
  return w.geometry();
}

function undercut(batch) {
  // Ambient occlusion below the sills and around downward-facing bevels.
  for(let i=0;i<batch.p.length;i+=3){
    const y=batch.p[i+1], ny=batch.n[i+1];
    const k=(.61+.39*clamp((y-.12)/.65,0,1))*(1+.28*Math.min(ny,0));
    batch.c[i]*=k;batch.c[i+1]*=k;batch.c[i+2]*=.08+.92*k;
  }
}

// Rivals are seen at a distance. Keep their silhouettes and liveries, but
// merge the wheels and opaque windows into one unshadowed chassis batch.
function distantChassis(d,root,map) {
  const w=d.body;
  const [rim]=wheels[d.id];
  w.append(d.trim);w.append(d.glass,0x293851);w.append(d.lamps,tint(white,1.65));
  for(const z of [d.ax,d.rear])for(const s of sides) {
    const x=s*(d.w+.102);
    w.tube([x-s*.224,d.rad,z],[x,d.rad,z],d.rad,rubber,12);
    const at=(angle,fraction,dx=.003)=>[x+s*dx,d.rad*(1+fraction*Math.cos(angle)),z+d.rad*fraction*Math.sin(angle)];
    for(let j=0;j<12;j++){
      const a=tau*j/12,b=tau*(j+1)/12;
      w.face([at(a,.68),at(b,.68),at(b,.613),at(a,.613)],rim,s);
      if(j%2===0)w.face([at(a-.25,.62),at(a+.03,.62),at(a,.14),at(a-.82,.14)],rim,s);
    }
  }
  w.attach(root,new T.MeshLambertMaterial({vertexColors:true,map}),false,false);
}
function contact(root,d) {
  const map=canvasMap(128,256,c=>{
    const glow=(x,z,w,h,opacity)=>{
      c.save();c.translate(x,z);c.scale(w,h);
      const gradient=c.createRadialGradient(0,0,0,0,0,1);
      gradient.addColorStop(0,'rgba(0,0,0,'+opacity+')');
      gradient.addColorStop(.56,'rgba(0,0,0,'+(opacity*.82)+')');
      gradient.addColorStop(1,'rgba(0,0,0,0)');
      c.fillStyle=gradient;c.fillRect(-1,-1,2,2);c.restore();
    };
    glow(64,128,62,124,.74);
    for(const z of [d.ax,d.rear]) {
      glow(64,128+z*41,57,53,.68);
      for(const s of sides) glow(64+s*35,128+z*41,17,24,.89);
    }
  });
  const m=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-1});
  const plane=new T.Mesh(new T.PlaneGeometry(3.08,6.24),m);
  plane.rotation.x=-Math.PI*.5;plane.position.y=.023;plane.renderOrder=-1;root.add(plane);
  return plane;
}

// An inexpensive specular sky and softbox capture. Unlike a live cube camera
// this stays a single texture read and doesn't render the course six times.
function reflection() {
  const faces=[];
  for(let i=0;i<6;i++) {
    const c=document.createElement('canvas');c.width=c.height=64;
    const ctx=c.getContext('2d');
    const grad=ctx.createLinearGradient(0,0,0,64);
    grad.addColorStop(0,'#839cd2');grad.addColorStop(.34,'#ecf0ff');
    grad.addColorStop(.44,'#7c88a8');grad.addColorStop(.48,'#222734');
    grad.addColorStop(.65,'#44445c');grad.addColorStop(1,'#101116');
    ctx.fillStyle=i===2?'#8294c5':i===3?'#1a1a25':grad;ctx.fillRect(0,0,64,64);
    if(i===2){
      ctx.fillStyle='#ffffff';
      for(let x=4;x<64;x+=18)ctx.fillRect(x,8,3,48);
    }else if(i!==3) {
      ctx.fillStyle='#ffffff';ctx.fillRect(8,15,46,3);ctx.fillRect(16,19,33,1);
      ctx.fillStyle='#3d485f';
      for(let j=0;j<11;j++)ctx.fillRect(j*6,26-(j%3)*2,4,8);
    }
    faces.push(c);
  }
  const tex=new T.CubeTexture(faces);
  tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true;
  return tex;
}

export function createCar(id=0,paint=0,low=false) {
  const root=new T.Group(),shell=new T.Group();
  root.name=cars[id].name;
  root.add(shell);
  const d={...shells[id],id,low};
  d.rear=d.ax+cars[id].wheelbase;
  const map=paintCar(d,paint);
  d.body=new Batch(plainUV); d.trim=new Batch();d.lamps=new Batch(plainUV);d.glass=new Batch();d.brakes=new Batch();
  panels(d);nose(d);tail(d);wings(d);bonnet(d);cabin(d);rallyPack(d);
  undercut(d.body);
  const brakes=new T.MeshBasicMaterial({vertexColors:true,color:0xe31a1d});
  d.brakes.attach(shell,brakes,false,false);
  const wheels=[];
  if(low) {
    distantChassis(d,shell,map);
  } else {
    const envMap=reflection();
    const gloss=new T.MeshPhongMaterial({vertexColors:true,map,specular:0x444954,shininess:64,envMap,combine:T.AddOperation,reflectivity:.082});
    const matte=new T.MeshPhongMaterial({vertexColors:true,specular:0x303339,shininess:34});
    const glass=new T.MeshPhongMaterial({
      color:0x091427,emissive:0x030711,specular:0x3e4651,shininess:82,envMap,combine:T.AddOperation,
      reflectivity:.181,transparent:true,opacity:.587,depthWrite:false
    });
    d.body.attach(shell,gloss);
    d.trim.attach(shell,matte);
    d.lamps.attach(shell,new T.MeshBasicMaterial({vertexColors:true,map}),false,false);
    d.glass.attach(shell,glass,false,false);
    const geometry=wheelGeometry(d);
    for(const z of [d.ax,d.rear])for(const side of sides){
      const wheel=new T.Mesh(geometry,matte);
      wheel.scale.x=side;
      wheel.position.set(side*(d.w-.019),d.rad,z);
      wheel.rotation.order='YXZ';
      wheel.castShadow=true;wheel.receiveShadow=true;
      wheels.push(wheel);root.add(wheel);
    }
  }
  const shadow=contact(root,d);
  const inverseRotation=new T.Quaternion();
  function setAirHeight(height,groundPitch=0) {
    // The body tilts with the road. Project the shadow vertically below it.
    shadow.position.set(0,-height,0);
    if(height>0)shadow.position.applyQuaternion(inverseRotation.copy(root.quaternion).invert());
    shadow.position.y+=.023;
    shadow.rotation.x=-Math.PI*.5+groundPitch;
    shadow.material.opacity=1/(1+height*1.7);
  }
  function hitNumber(camera,xNDC,yNDC) {
    if(id!==0)return false;
    const ray=new T.Raycaster();
    ray.setFromCamera({x:xNDC,y:yNDC},camera);
    const hit=ray.intersectObject(shell,true)[0];
    if(!hit)return false;
    // Use the visible face of the door so clicking the hood or the far
    // side through the glass cannot activate the decal.
    const hitPoint=shell.worldToLocal(hit.point);
    return Math.abs(Math.abs(hitPoint.x)-d.w)<.035 &&
      Math.hypot(hitPoint.z+.299,hitPoint.y-.543)<.267;
  }
  const invRadius=1/d.rad;
  let spin=0,braking=false;
  function update(dt,speedMps,steerRadians,brake,pitch=0,roll=0,heave=0) {
    spin=(spin-dt*speedMps*invRadius)%tau;
    for(let i=0;i<wheels.length;i++) wheels[i].rotation.set(spin,i<2?-steerRadians:0,0);
    shell.rotation.set(pitch,0,roll);shell.position.y=heave;
    if(!!brake!==braking) {
      braking=!!brake;brakes.color.set(braking?0xff6750:0xe31a1d);
      if(braking)brakes.color.multiplyScalar(2.3);
    }
  }
  return {root,wheels,shadow,update,setAirHeight,hitNumber,dispose:()=>disposeTree(root)};
}
