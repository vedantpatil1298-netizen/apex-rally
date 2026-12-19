// Mesh builder shared by the four cars and the service bay. Each material on a
// rigid piece becomes one draw call, independent of the number of details.
import * as T from '../vendor/three.js';

const colorCache = new Map();
const colorOf = c => {
  if (c?.isColor) return c;
  if (!colorCache.has(c)) colorCache.set(c, new T.Color(c));
  return colorCache.get(c);
};
export const tint = (c, f) => colorOf(c).clone().multiplyScalar(f);
export const mix = (a, b, t) => a + (b - a) * t;
export const along = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const sum = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const k = 1 / (Math.hypot(...a) || 1); return [a[0]*k, a[1]*k, a[2]*k]; };
const dot = (a,b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
export const tau = 2 * Math.PI;
export const sides = [-1,1];
const block = [
  [[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]],
  [[1,-1,1],[1,-1,-1],[1,1,-1],[1,1,1]],
  [[-1,-1,1],[-1,-1,-1],[1,-1,-1],[1,-1,1]],
  [[-1,1,-1],[-1,1,1],[1,1,1],[1,1,-1]],
  [[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1]],
  [[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]
];

// 'out' is an outward normal hint: +/-1 for x, +/-2 for y, +/-3 for z,
// or an arbitrary direction. This also fixes winding on mirrored panels.
export class Batch {
  constructor(uv = null) {
    this.p = []; this.c = []; this.n = [];
    this.u = uv ? [] : null;
    this.white = uv;
  }
  tri(a,b,c,col,out,ua,ub,uc) {
    const e1 = sub(b,a), e2 = sub(c,a);
    const n = unit(cross(e1,e2));
    if (out && (typeof out === 'number' ? n[Math.abs(out)-1]*out : dot(n,out)) < 0) {
      [b,c] = [c,b];
      [ub,uc] = [uc,ub];
      n[0]*=-1; n[1]*=-1; n[2]*=-1;
    }
    const {r,g,b:blue} = colorOf(col);
    this.p.push(...a,...b,...c);
    this.c.push(r,g,blue,r,g,blue,r,g,blue);
    this.n.push(...n,...n,...n);
    if(this.u) this.u.push(...(ua||this.white),...(ub||this.white),...(uc||this.white));
  }
  face(points,col,out,uv) {
    for(let i=1; i<points.length-1; i++)
      this.tri(points[0],points[i],points[i+1],col,out,uv?.[0],uv?.[i],uv?.[i+1]);
  }
  // A box may be passed an Euler rotation, or three basis vectors.
  box(center,size,col,rot) {
    let axes = null;
    if (rot) {
      if (Array.isArray(rot[0])) axes = rot;
      else {
        const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)).elements;
        axes = [m.slice(0,3),m.slice(4,7),m.slice(8,11)];
      }
    }
    const x=size[0]*.5, y=size[1]*.5, z=size[2]*.5;
    const point = axes
      ? ([a,b,c])=>sum(sum(sum(center,axes[0],x*a),axes[1],y*b),axes[2],z*c)
      : ([a,b,c])=>[center[0]+x*a,center[1]+y*b,center[2]+z*c];
    for (const f of block) this.face(f.map(point),col);
  }
  bar(a,b,width,col,depth=width) {
    const axis = sub(b,a), z = unit(axis);
    const x = unit(cross(Math.abs(z[1])>.95?[0,0,-1]:[0,1,0],z));
    this.box(along(a,b,.5),[width,depth,Math.hypot(...axis)],col,[x,cross(z,x),z]);
  }
  tube(a,b,r,col,n=8,r2=r,caps=true) {
    const dir = unit(sub(b,a));
    const u = unit(cross(Math.abs(dir[1])>.95?[0,0,-1]:[0,1,0],dir)), v = cross(dir,u);
    const ring = (p,k,t) => sum(sum(p,u,k*Math.cos(t)),v,k*Math.sin(t));
    let pa=ring(a,r,0),pb=ring(b,r2,0);
    for(let i=1; i<=n; i++){
      const qa=ring(a,r,tau*i/n),qb=ring(b,r2,tau*i/n);
      this.face([pa,qa,qb,pb],col);
      if(caps){this.tri(pa,a,qa,col);this.tri(pb,qb,b,col);}
      pa=qa;pb=qb;
    }
  }
  append(other,tone=0xffffff) {
    const {r,g,b}=colorOf(tone);
    for(let i=0;i<other.p.length;i+=3){
      this.p.push(other.p[i],other.p[i+1],other.p[i+2]);
      this.n.push(other.n[i],other.n[i+1],other.n[i+2]);
      this.c.push(other.c[i]*r,other.c[i+1]*g,other.c[i+2]*b);
      if(this.u) {
        const j=i/3*2;
        if(other.u) this.u.push(other.u[j],other.u[j+1]);
        else this.u.push(...this.white);
      }
    }
  }
  geometry() {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
    if(this.u) g.setAttribute('uv',new T.Float32BufferAttribute(this.u,2));
    g.computeBoundingSphere();
    return g;
  }
  attach(parent,material,cast=true,receive=true) {
    const mesh = new T.Mesh(this.geometry(), material);
    mesh.castShadow = cast;mesh.receiveShadow = receive;
    parent.add(mesh);
    return mesh;
  }
}

export function canvasMap(width,height,draw) {
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');
  draw(ctx);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}
export function disposeTree(root) {
  const disposable = new Set();
  root.traverse(o=>{
    if(o.geometry) disposable.add(o.geometry);
    if(o.material) {
      disposable.add(o.material);
      if(o.material.map) disposable.add(o.material.map);
      if(o.material.envMap) disposable.add(o.material.envMap);
    }
    if(o.shadow) disposable.add(o.shadow);
  });
  for (const o of disposable) o.dispose();
  root.removeFromParent();
}
