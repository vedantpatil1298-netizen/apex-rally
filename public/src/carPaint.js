// Local, procedurally painted decal sheet. The side panels are unwrapped in
// car coordinates, so the vinyl can flow over arches without extra geometry.
import { canvasMap } from './carGeometry.js';
import { cars, paints } from './data.js';

export const plainUV=[.5,.045];
export const uv=(x,y)=>[x/1024,1-y/1024];
export function rect(x,y,w,h) {
  return [uv(x,y+h),uv(x+w,y+h),uv(x+w,y),uv(x,y)];
}
export const patches = {
  mesh:rect(805,470,212,210), plate:rect(316,476,472,127),
  name:rect(317,623,471,57), head:rect(316,707,472,113),
  fog:rect(808,704,207,207), tail:rect(7,780,290,107),
  roof:rect(5,470,294,294)
};
const paper='#fbfaf2', ink='#131929';
function polygon(c,color,points){
  c.fillStyle=color;c.beginPath();c.moveTo(...points[0]);
  for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
  c.closePath();c.fill();
}
const fill=(c,color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
function disc(c,color,x,y,r){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
}
function print(c,s,x,y,size,color,w){
  c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
  c.font='italic 1000 '+size+'px Arial, Helvetica, sans-serif';
  c.fillText(String(s),x,y,w);
}
function livery(c,d,mirror) {
  const {f,r,id,paint,stripe,number}=d, scale=1016/(r-f), base=mirror?464:232;
  c.save();
  c.beginPath(); c.rect(0,base-232,1024,232);c.clip();
  fill(c,paint,0,base-232,1024,232);
  c.translate(4-f*scale,base+12);
  c.scale(scale,-220);
  if(id===0) {
    polygon(c,stripe,[
      [-.081,.393],[.675,.631],[.277,.576],[1.615,.959],[1.279,.789],[2.24,.988],
      [2.24,.837],[1.05,.656],[1.344,.794],[.798,.673],[1.027,.692],[.525,.484],
      [.913,.536],[.507,.328],[1.706,.543],[1.615,.442],[.057,.104],[.549,.438]
    ]);
    polygon(c,stripe,[[-.826,.142],[-.053,.331],[-.253,.207],[-.625,.142]]);
    polygon(c,stripe,[[f,.304],[-1.53,.479],[f,.186]]);
  } else if(id===1) {
    polygon(c,stripe,[[f,.412],[-.71,.412],[.64,.961],[r,.961],[r,.733],[.829,.733],[-.47,.22],[f,.22]]);
    polygon(c,ink,[[f,.443],[-.727,.443],[.621,.992],[.444,.992],[-.823,.493],[f,.493]]);
    polygon(c,ink,[[.456,.246],[1.73,.742],[r,.742],[r,.597],[.761,.246]]);
    fill(c,stripe,f,.102,r-f,.102);
    fill(c,ink,f,.195,r-f,.037);
  } else if(id===2) {
    fill(c,stripe,f,.688,r-f,.122);
    fill(c,'#fab632',f,.645,r-f,.033);
    fill(c,'#d94824',f,.601,r-f,.03);
    polygon(c,stripe,[[f,.18],[r,.18],[r,.31],[.65,.31],[-.1,.253],[f,.253]]);
    polygon(c,'#e79a22',[[.19,.295],[.64,.335],[.73,.44],[.288,.407]]);
  } else if(id===3) {
    polygon(c,stripe,[[f,.682],[-.197,.682],[.76,.18],[r,.18],[r,.504],[.708,.504],[.164,.883],[f,.883]]);
    polygon(c,stripe,[[.18,.915],[.717,.534],[1.93,.534],[1.93,.91],[.86,.882]]);
    polygon(c,ink,[[f,.148],[.654,.148],[.433,.264],[f,.264]]);
    for(let i=0;i<3;i++) {
      const z=.59+i*.14;
      polygon(c,'#ec421a',[[z,.875],[z+.084,.875],[z+.394,.538],[z+.31,.538]]);
    }
    fill(c,'#ec421a',f,.64,1.24,.034);
  } else if(id===4) {
    // A diagonal mountain range wraps around the pickup bed.
    fill(c,stripe,f,.12,r-f,.208);
    fill(c,paper,f,.318,r-f,.047);
    polygon(c,stripe,[[.023,.268],[.724,.799],[.882,.632],[1.269,.939],[1.663,.62],[1.946,.831],[r,.571],[r,.235]]);
    polygon(c,paper,[[.37,.526],[.724,.799],[.882,.632],[.682,.712],[.612,.651],[.58,.683]]);
    polygon(c,paper,[[.94,.678],[1.269,.939],[1.551,.711],[1.273,.846],[1.195,.791],[1.168,.835]]);
    fill(c,stripe,f,.731,1.287,.089);
    fill(c,paper,f,.838,1.39,.034);
  } else if(id===5) {
    polygon(c,ink,[[f,.317],[.057,.317],[.75,.876],[r,.876],[r,.141],[f,.141]]);
    polygon(c,stripe,[[f,.208],[.121,.208],[.794,.81],[r,.81],[r,.667],[.931,.667],[.336,.166],[f,.166]]);
    for(let i=0;i<4;i++) {
      const z=.036+i*.118;
      polygon(c,paper,[[z,.407],[z+.044,.407],[z+.343,.774],[z+.299,.774]]);
    }
    fill(c,paper,f,.689,.816,.051);
    fill(c,stripe,f,.755,.816,.036);
  } else if(id===6) {
    fill(c,ink,f,.135,r-f,.201);
    fill(c,stripe,f,.289,r-f,.079);
    fill(c,paper,f,.384,r-f,.026);
    polygon(c,stripe,[[.124,.288],[.594,.746],[r,.746],[r,.827],[.554,.827],[.043,.368]]);
    polygon(c,paper,[[.282,.37],[.647,.686],[r,.686],[r,.713],[.635,.713],[.242,.37]]);
    for(const z of [-.723,-.636,-.549])polygon(c,ink,[[z,.739],[z+.052,.739],[z+.107,.514],[z+.055,.514]]);
  } else if(id===7) {
    polygon(c,stripe,[[f,.145],[f,.388],[-.605,.492],[.259,.289],[.732,.904],[r,.898],[r,.147]]);
    polygon(c,paper,[[.041,.319],[.299,.495],[.546,.899],[.359,.431],[.219,.291]]);
    for(const z of [.462,.688,.914,1.14,1.366]){
      polygon(c,paint,[[z,.342],[z+.104,.342],[z+.436,.804],[z+.33,.804]]);
    }
    fill(c,paper,f,.594,1.139,.056);
    fill(c,stripe,f,.663,1.292,.057);
  } else if(id===8) {
    const violet='#8c47fc';
    polygon(c,stripe,[[f,.389],[-.64,.343],[.203,.247],[.758,.788],[r,.892],[r,.812],[.812,.713],[.237,.159],[f,.268]]);
    polygon(c,violet,[[f,.858],[-.671,.563],[-.09,.268],[.323,.675],[.687,.836],[.308,.727],[-.127,.438],[-.684,.631],[f,.931]]);
    polygon(c,violet,[[.782,.672],[r,.751],[r,.197],[1.921,.598],[1.29,.608],[.31,.152]]);
    polygon(c,stripe,[[f,.774],[-.538,.596],[-.618,.646],[f,.832]]);
    for(let j=0;j<4;j++) {
      const z=.266+j*.097;
      polygon(c,stripe,[[z,.502],[z+.04,.502],[z+.19,.677],[z+.166,.677]]);
    }
  }
  // Separate left and right artwork keeps the race number legible on both sides.
  const z=[-.299,-.21,-.265,-.245,-.316,-.195,-.202,-.279,-.26][id], y=id===2?.485:.543;
  c.translate(z,y);
  if(id===8){
    disc(c,stripe,0,0,.262);
    disc(c,ink,0,0,.233);
  } else if(id===0||id===2||id===5||id===6) {
    disc(c,ink,0,0,id===0?.264:.259);disc(c,paper,0,0,id===0?.259:.252);
  } else {
    fill(c,ink,-.257,-.255,.514,.512);
    fill(c,paper,-.25,-.248,.5,.497);
    fill(c,ink,-.25,.175,.5,.079);
    fill(c,'#ffbd19',-.225,.2,.45,.029);
    c.translate(0,-.037);
  }
  c.scale(mirror?-1:1,-1);
  print(c,number,-.018,.018,.362,id===8?stripe:ink,.391);
  c.restore();
}
function laminate(c,d) {
  fill(c,'#ffffff',0,0,1024,1024);
  livery(c,d,false);livery(c,d,true);
  // Roof number, rear plate and model badge.
  const roof=d.id===5?'#ffffff':d.id===7?'#111520':d.paint;
  fill(c,roof,0,464,304,306);
  disc(c,d.id===8?d.stripe:ink,152,617,128);disc(c,d.id===8?ink:paper,152,617,d.id===8?114:124);
  print(c,d.number,142,629,179,d.id===8?d.stripe:ink,188);
  fill(c,paper,310,470,485,142);
  fill(c,d.stripe,316,476,44,128);
  print(c,'AR '+String(d.number).padStart(2,'0'),566,551,113,ink,375);
  fill(c,'#0b0e18',310,615,485,75);
  print(c,cars[d.id].name.toUpperCase(),548,655,59,'#ebedf2',431);
  // Recessed diamond-pattern grille.
  c.save();c.beginPath();c.rect(799,465,224,220);c.clip();
  fill(c,'#080a10',799,465,224,220);
  for(let i=-232;i<=240;i+=9) {
    c.strokeStyle='#454855';c.lineWidth=1.6;
    c.beginPath();c.moveTo(799+i,465);c.lineTo(1023+i,685);c.moveTo(1023+i,465);c.lineTo(799+i,685);c.stroke();
  }
  c.restore();
  const head=c.createLinearGradient(0,707,0,820);
  [[0,'#a79d85'],[.3,'#ffe3a3'],[.42,'#fffbee'],[.7,'#fffbea'],[1,'#ffc05a']].forEach(([p,col])=>head.addColorStop(p,col));
  fill(c,head,310,701,485,125);
  fill(c,'#f0a635',708,703,78,120);
  for(let i=317;i<789;i+=9)fill(c,'#5c303422',i,707,2,113);
  fill(c,'#4a4847',701,704,7,119);
  fill(c,'#ffe4a3',710,737,77,24);
  const fog=c.createRadialGradient(912,808,4,912,808,104);
  fog.addColorStop(0,'#ffffef');fog.addColorStop(.28,'#ffe596');fog.addColorStop(.79,'#ffb601');fog.addColorStop(1,'#864510');
  disc(c,fog,912,808,108);
  for(let i=858;i<975;i+=12)fill(c,'#ffffff33',i,735,5,144);
  // Lens ribs model the segmented rear lamps in one draw.
  const lens=c.createLinearGradient(0,778,0,888);
  lens.addColorStop(0,'#5a020b');lens.addColorStop(.21,'#f43423');lens.addColorStop(.52,'#bd1121');
  lens.addColorStop(.74,'#860a1a');lens.addColorStop(1,'#50000a');
  fill(c,lens,0,772,304,120);
  fill(c,'#e77813',231,783,63,53);
  fill(c,'#dfccbf',9,786,59,34);
  for(let i=9;i<296;i+=8)fill(c,'#49020d33',i,780,2,108);
  for(let j=785;j<884;j+=9)fill(c,'#ffffff18',8,j,287,2);
}
export function paintCar(d,paint) {
  const config=cars[d.id], color=paints[paint]?.color || config.color;
  let stripe=config.stripe;
  if(d.id===0 && (paint===3||paint===5)) stripe='#13234c';
  if(d.id===1 && (paint===3||paint===5)) stripe='#df1829';
  if(d.id===2 && (paint===1||paint===4)) stripe='#30d8b9';
  if(d.id===3 && (paint===1||paint===4)) stripe='#fff0dc';
  if((d.id===4||d.id===7) && (paint===1||paint===4)) stripe='#ff9826';
  if(d.id===5 && paint===2) stripe='#00ebbf';
  if(d.id===6 && (paint===3||paint===5)) stripe='#42204c';
  if(d.id===8 && (paint===3||paint===5)) stripe='#6435bc';
  d.paint=color;d.stripe=stripe;d.number=config.number;
  const size=d.low?512:1024;
  const map=canvasMap(size,size,c=>{
    c.scale(size/1024,size/1024);
    laminate(c,d);
  });
  if(d.low) map.anisotropy=1;
  return map;
}
