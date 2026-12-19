import * as T from '../vendor/three.js'
import {random,clamp} from './data.js'

const {sin,cos,PI,abs,pow}=Math
const tau=PI*2
export const climates=[
  {sky:'#4b8aca',low:'#ffcd97',fog:'#ffdaa8',sun:'#ffdf9d',light:4.1,ambient:'#c0d7fb',bounce:'#c7a684',fill:1.9,
   grass:'#808038',verge:'#c7a55d',road:'#be956c',rock:'#78726a',bush:'#4a641d',bark:'#614132',leaf:'#265246',tip:'#76952e',ridge:'#385768',peak:'#746f79',snow:'#fff2e4',az:.38,alt:.35},
  {sky:'#0766be',low:'#deefff',fog:'#cde6ff',sun:'#fff4d5',light:2.77,ambient:'#c5ddff',bounce:'#e7cba2',fill:1.65,
   grass:'#9baf4b',verge:'#c9aa76',road:'#585766',rock:'#c3a382',bush:'#3c7e31',bark:'#6b4937',leaf:'#194c36',tip:'#528036',ridge:'#54819a',peak:'#829eac',snow:'#a4b7c8',az:-.73,alt:.91},
  {sky:'#219ad2',low:'#ffdfa9',fog:'#ffdbb6',sun:'#ffddae',light:2.85,ambient:'#c4d4fb',bounce:'#ffc099',fill:1.70,
   grass:'#b86636',verge:'#df8c42',road:'#da955c',rock:'#ad542e',bush:'#aa8f39',bark:'#6f722c',leaf:'#437135',tip:'#87a04c',ridge:'#a76459',peak:'#ae5948',snow:'#f6a763',az:-.55,alt:.51},
  {sky:'#263664',low:'#ffafaa',fog:'#bbc5ee',sun:'#ffb094',light:1.83,ambient:'#a9baff',bounce:'#b2aee1',fill:2.35,
   grass:'#d7e3ff',verge:'#eaf0ff',road:'#bccce3',rock:'#768196',bush:'#dde5fd',bark:'#3e3540',leaf:'#223853',tip:'#ccdbef',ridge:'#4b567f',peak:'#756a8d',snow:'#fff1ff',az:.3,alt:.17}
]
const col = hex=>new T.Color(hex)
const interp=(a,b,t)=>a+(b-a)*t

// A compact non-indexed mesh builder for the scenery. Faces of rigid objects stay sharp.
export class Batch {
  p=[];c=[]
  tri(a,b,c,color,shade=1){
    const rgb=typeof color==='object'?color:col(color)
    this.p.push(...a,...b,...c)
    for(let j=0;j<3;j++)this.c.push(rgb.r*shade,rgb.g*shade,rgb.b*shade)
  }
  quad(a,b,c,d,color,shade=1){
    this.tri(a,b,c,color,shade); this.tri(a,c,d,color,shade)
  }
  box(x,y,z,w,h,d,color,rot=0){
    const a=cos(rot)*w/2,b=sin(rot)*w/2,c=cos(rot)*d/2,e=sin(rot)*d/2
    const pts=[]
    for(const j of [-h/2,h/2]){
      pts.push([x-a+e,y+j,z-b-c],[x+a+e,y+j,z+b-c],[x+a-e,y+j,z+b+c],[x-a-e,y+j,z-b+c])
    }
    this.quad(pts[7],pts[6],pts[5],pts[4],color)
    this.quad(pts[0],pts[1],pts[2],pts[3],color,.72)
    for(let i=0;i<4;i++){
      const k=(i+1)%4
      this.quad(pts[i],pts[i+4],pts[k+4],pts[k],color)
    }
  }
  stack(x,y,z,rx,ry,rz,n,rings,color,noise,rand,angle=0){
    let prev
    const jitter=Array.from({length:n},()=>1+noise*(rand()-.5))
    for (const [height,radius,tone,skew=0] of rings){
      const ring=[]
      for(let i=0;i<n;i++){
        const a=i*tau/n+angle
        ring.push([x+rx*(cos(a)*radius*jitter[i]+skew),y+ry*(height+noise*(rand()-.5)*.16),z+rz*sin(a)*radius*jitter[i]])
      }
      if(prev)for(let i=0;i<n;i++){
        const j=(i+1)%n
        this.quad(prev[i],ring[i],ring[j],prev[j],color,tone*(.86+.24*rand()))
      }
      prev=ring
    }
  }
  geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  }
}
export function mesh(parent,g,m,cast=true,receive=true){
  const obj=new T.Mesh(g,m)
  obj.castShadow=cast;obj.receiveShadow=receive
  parent.add(obj)
  return obj
}
export function canvasTexture(width,height,paint){
  const c=document.createElement('canvas')
  c.width=width;c.height=height
  paint(c.getContext('2d'),width,height)
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  return tex
}

// Periodic value noise keeps long strips of road continuous at the texture seam.
function noiseMap(w,h,octaves,rng){
  const data=new Float32Array(w*h)
  for(const [cols,rows,amp] of octaves){
    const field=Float32Array.from({length:cols*rows},()=>rng()-.5)
    for(let y=0;y<h;y++){
      const v=y*rows/h,vi=v|0,t=v-vi,a=vi*cols,b=(vi+1)%rows*cols
      for(let x=0;x<w;x++){
        const u=x*cols/w,i=u|0,j=(i+1)%cols,s=u-i
        data[y*w+x]+=amp*interp(interp(field[a+i],field[a+j],s),interp(field[b+i],field[b+j],s),t)
      }
    }
  }
  return data
}

export function makeRoad(id){
  const rng=random(id*314+6),color=col(climates[id].road).convertLinearToSRGB()
  const tarmac=id===1, snow=id===3
  const tex=canvasTexture(512,1024,(ctx,w,h)=>{
    const n=noiseMap(w,h,[[10,8,19],[29,9,15],[80,27,15],[90,135,19],[238,452,32]],rng)
    const pix=ctx.createImageData(w,h)
    for(let j=0;j<h;j++){
      const wander=sin(tau*j/h)*.008+sin(tau*3*j/h)*.003
      for(let i=0;i<w;i++){
        const p=j*w+i, u=i/w, x=abs(u-.5)
        const ruts=abs(abs(abs(u-.5+wander)-.209)-.085)
        const tire=Math.exp(-ruts*ruts*750)*(tarmac?4:snow?31:24)
        const edge=(x>.404?pow((x-.404)*10,1.5):0)
        let k=(n[p]+(rng()-.5)*(tarmac?34:47))*(snow?.66:tarmac?.57:1)
        k+=edge*(tarmac?12:-32)-tire
        if(tarmac && x>.448 && x<.464)k+=126
        pix.data[p*4]=color.r*255+k
        pix.data[p*4+1]=color.g*255+k
        pix.data[p*4+2]=color.b*255+k
        pix.data[p*4+3]=255
      }
    }
    ctx.putImageData(pix,0,0)
    for(let i=0;i<(tarmac?1500:13000);i++){
      const x=rng()*w,y=rng()*h
      const size=(.3+pow(rng(),4)*2.1)*(.38+abs(x/w-.5)*1.45)
      ctx.fillStyle=rng()<.6?'#1e16133f':'#fff2ca48'
      ctx.fillRect(x,y,size*1.23,size)
    }
    if(!tarmac)for(let i=0;i<490;i++){
      const x=rng()*w,y=rng()*h
      ctx.fillStyle=rng()<.7?'#42312613':'#ffedc814'
      ctx.fillRect(x,y,1+rng()*3,6+100*rng())
    }
  })
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4
  return tex
}
export function terrainTex(){
  const rng=random(329)
  const tex=canvasTexture(256,256,(ctx,w,h)=>{
    const data=noiseMap(w,h,[[5,5,60],[11,13,45],[32,32,46],[83,83,40]],rng)
    const pixels=ctx.createImageData(w,h)
    for(let i=0;i<w*h;i++){
      const c=224+data[i]+(rng()-.5)*48
      pixels.data[i*4]=pixels.data[i*4+1]=pixels.data[i*4+2]=c
      pixels.data[i*4+3]=255
    }
    ctx.putImageData(pixels,0,0)
  })
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  return tex
}
export function sunVector(id){
  const {az,alt}=climates[id]
  return new T.Vector3(sin(az)*cos(alt),sin(alt),-cos(az)*cos(alt))
}


let skies
export function loadSkies(){
  if(!skies)skies=new T.TextureLoader().loadAsync('/assets/skies.webp').then(tex=>{
    tex.colorSpace=T.SRGBColorSpace
    tex.generateMipmaps=false
    tex.minFilter=T.LinearFilter
    return tex
  })
  return skies
}
export function sky(scene,id){
  const c=climates[id],group=new T.Group()
  const sun=sunVector(id)
  const mat=new T.ShaderMaterial({
    uniforms:{topColor:{value:col(c.sky)},horizon:{value:col(c.low)},sun:{value:sun},
      panorama:{value:null},useMap:{value:0},band:{value:id},day:{value:id===3?.14:id===0?.72:.27}},
    side:T.BackSide,fog:false,depthWrite:false,
    vertexShader:`varying vec3 ray;
    void main(){ ray=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`varying vec3 ray;uniform vec3 sun,topColor,horizon;uniform float day,band,useMap;
    uniform sampler2D panorama;
    void main(){
      vec3 n=normalize(ray);
      float d=max(0.,dot(n,sun));
      float phi=atan(n.x,-n.z)/3.14159265;
      float u=abs(mod(phi+(band==3.? .68:band==0.?.208:.411)+1.,2.)-1.);
      float raw=asin(n.y)*1.78+(band==1. ? .16 : .084);
      float v=(3.-band+clamp(raw,.017,.98))*.25;
      vec3 rgb=mix(horizon,topColor,smoothstep(-.08,.64,n.y));
      vec3 tex=texture2D(panorama,vec2(u,v)).rgb;
      rgb=mix(rgb,tex,(1.-smoothstep(.88,1.15,raw))*useMap);
      vec3 glow=vec3(1.,.64,.31)*day;
      rgb+=glow*(pow(d,20.)*.32+pow(d,160.)*1.12+pow(d,1250.)*3.);
      rgb+=vec3(1.2,1.,.78)*smoothstep(.99959,.9998,d);
      gl_FragColor=vec4(rgb,1.);
      #include <colorspace_fragment>
    }`
  })
  loadSkies().then(tex=>{mat.uniforms.panorama.value=tex;mat.uniforms.useMap.value=1}).catch(()=>{})
  const dome=mesh(group,new T.SphereGeometry(740,32,18),mat,false,false)
  dome.renderOrder=-20
  if(id===1){
    const sea=mesh(group,new T.PlaneGeometry(1140,1140),new T.ShaderMaterial({
      vertexShader:`varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec3 p;void main(){
        float d=length(p.xy);
        vec3 blue=mix(vec3(.025,.55,.62),vec3(.016,.21,.53),smoothstep(20.,155.,d));
        blue=mix(blue,vec3(.43,.72,.93),smoothstep(150.,520.,d));
        blue+=.021*sin(p.x*.21+p.y*2.)+.008*sin(2.5*p.x-3.*p.y);
        gl_FragColor=vec4(blue,1.);
        #include <colorspace_fragment>
      }`
    }),false,false)
    sea.rotation.x=-PI/2;sea.position.y=-27
  }
  scene.add(group)
  return group
}
