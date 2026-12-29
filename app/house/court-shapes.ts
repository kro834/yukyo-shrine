import * as THREE from 'three';
import {plankCrop} from '../timber-crop.ts';
/** The hand-shaped pieces of the great courts: bent and tapered limbs, beams that rise at their ends, field stones. Pure
 * geometry in local metres; every piece is used up by the kit that takes it. */
export type V3=readonly [x:number,y:number,z:number];
export type Rgb=readonly [r:number,g:number,b:number];
/** How the photograph lies on a piece: one plank along its length, a lacquered length, or plain metres. */
export type Coat='plank'|'lacquer'|'metre';
/** What `outdoorTimber` is multiplied with to come out as a surface of 100 % grey: the photographed planks are dark. */
export const PALE=19;
/** Share of light that a painted vertex gives back, by its height, by how far it looks up (−1…1) and by its place along the piece (0…1). Only for `outdoorTimber`. */
export type Paint=(y:number,up:number,along:number)=>Rgb;
export type Look={coat?:Coat;paint?:Paint;/** Which plank of the photograph, 0…1. */plank?:number};

class Mesh{
  readonly p:number[]=[];readonly n:number[]=[];readonly t:number[]=[];readonly c:number[]=[];readonly i:number[]=[];
  at(p:V3,n:V3,u:number,v:number,color?:Rgb){this.p.push(p[0],p[1],p[2]);this.n.push(n[0],n[1],n[2]);this.t.push(u,v);if(color)this.c.push(color[0]*PALE,color[1]*PALE,color[2]*PALE);return this.p.length/3-1;}
  done(authored=true){
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.t,2));
    if(this.c.length)g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.setIndex(this.i);if(authored)g.userData.surfaceUV='authored';return g;
  }
}
const sub=(a:V3,b:V3):V3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cross=(a:V3,b:V3):V3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a:V3,b:V3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit=(a:V3):V3=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l];};
export const mix=(a:V3,b:V3,t:number):V3=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
/** The same line without corners: it passes through every point, `parts` steps from one to the next. */
export const grown=(line:readonly V3[],parts:number):V3[]=>line.slice(1).flatMap((b,i)=>{
  const a=line[i],p=line[i-1]??a,q=line[i+2]??b;
  return Array.from({length:parts},(_,k)=>{const t=(k+1)/parts,at=(n:0|1|2)=>.5*(2*a[n]+(b[n]-p[n])*t+(2*p[n]-5*a[n]+4*b[n]-q[n])*t*t+(3*a[n]-p[n]-3*b[n]+q[n])*t*t*t);return [at(0),at(1),at(2)] as V3;});
}).reduce<V3[]>((all,p)=>(all.push(p),all),[line[0]]);
/** Metres walked along a line at each of its points. */
const lengths=(line:readonly V3[])=>{const out=[0];for(let i=1;i<line.length;i++)out.push(out[i-1]+Math.hypot(...sub(line[i],line[i-1])));return out;};
/** The photograph shows planks 1.5 m broad and 3.3 m long with dark seams at their ends: a piece keeps to one of them. */
const lay=(coat:Coat,plank:number,length:number)=>{
  const [low,high]=plankCrop(plank),reach=Math.min(.86,Math.max(.12,length*.3)),start=.05+plank*(.90-reach);
  return (along:number,across:number,round:number):[number,number]=>coat==='plank'?[start+reach*along/length,low+(high-low)*round]:coat==='lacquer'?[.45+across*.3,along/2.5]:[across/2.2,along/2.2];
};
/** A round limb along a bent line; its thickness may change from point to point. `close` puts a cap on the far end. */
export function limb(line:readonly V3[],radius:(i:number)=>number,sides:number,{coat='plank',paint,plank=.4}:Look={},close=false){
  const m=new Mesh(),run=lengths(line),total=run[run.length-1]||1,put=lay(coat,plank,total);let side:V3=[1,0,0];
  line.forEach((q,i)=>{
    const t=unit(sub(line[Math.min(line.length-1,i+1)],line[Math.max(0,i-1)]));
    // Carried along from ring to ring, so that the limb does not twist where it bends.
    side=i?unit(sub(side,[t[0]*dot(side,t),t[1]*dot(side,t),t[2]*dot(side,t)])):unit(cross(Math.abs(t[1])>.9?[0,0,1]:[0,1,0],t));
    const up=cross(t,side),r=radius(i);
    for(let k=0;k<=sides;k++){const a=k/sides*Math.PI*2,c=Math.cos(a),s=Math.sin(a),n:V3=[side[0]*c+up[0]*s,side[1]*c+up[1]*s,side[2]*c+up[2]*s],p:V3=[q[0]+n[0]*r,q[1]+n[1]*r,q[2]+n[2]*r],[u,v]=put(run[i],k/sides*Math.PI*2*r,1-Math.abs(2*k/sides-1));
      const at=m.at(p,n,u,v,paint?.(p[1],n[1],run[i]/total));if(i&&k<sides)m.i.push(at-sides-1,at-sides,at+1,at-sides-1,at+1,at);}
  });
  if(close){const i=line.length-1,t=unit(sub(line[i],line[i-1])),ring=m.p.length/3-sides-1,o=m.p.length/3;for(let k=0;k<sides;k++){const j=(ring+k)*3,p:V3=[m.p[j],m.p[j+1],m.p[j+2]];m.at(p,t,m.t[(ring+k)*2],m.t[(ring+k)*2+1],paint?.(p[1],t[1],1));if(k>1)m.i.push(o,o+k-1,o+k);}}
  return m.done(coat!=='metre'||undefined);
}
/** A sawn member along a line that may rise and fall: `section` is its outline as one looks along it, [aside, up] in turn
 * against the clock. Its ends are cut plumb, as every carpenter does. */
export function member(line:readonly V3[],section:readonly (readonly [number,number])[],{coat='plank',paint,plank=.4}:Look={},ends=true){
  const m=new Mesh(),run=lengths(line),total=run[run.length-1],put=lay(coat,plank,total),a=line[0],b=line[line.length-1],flat=Math.hypot(b[0]-a[0],b[2]-a[2])||1,way:V3=[(b[0]-a[0])/flat,0,(b[2]-a[2])/flat],side:V3=[-way[2],0,way[0]],n=section.length;
  const point=(q:V3,[s,u]:readonly [number,number]):V3=>[q[0]+side[0]*s,q[1]+u,q[2]+side[2]*s];let round=0,girth=0;for(let k=0;k<n;k++){const c=section[k],d=section[(k+1)%n];girth+=Math.hypot(d[0]-c[0],d[1]-c[1]);}
  for(let k=0;k<n;k++){
    const c=section[k],d=section[(k+1)%n],w=Math.hypot(d[0]-c[0],d[1]-c[1]),face:V3=unit([side[0]*(d[1]-c[1]),-(d[0]-c[0]),side[2]*(d[1]-c[1])]);
    line.forEach((q,i)=>{
      const s=unit(sub(line[Math.min(line.length-1,i+1)],line[Math.max(0,i-1)])),lean=unit([face[0]-s[0]*dot(face,s),face[1]-s[1]*dot(face,s),face[2]-s[2]*dot(face,s)]);
      for(const [e,o] of [[c,0],[d,w]] as const){const p=point(q,e),[u,v]=put(run[i],round+o,(round+o)/girth),at=m.at(p,lean,u,v,paint?.(p[1],lean[1],run[i]/total));if(i&&o)m.i.push(at-3,at,at-2,at-3,at-1,at);}
    });
    round+=w;
  }
  if(ends)for(const [q,out,flip] of [[a,-1,true],[b,1,false]] as const){const f:V3=[way[0]*out,0,way[2]*out],o=m.p.length/3;section.forEach(e=>{const p=point(q,e),[u,v]=put(0,e[0],.5+e[1]*.4);m.at(p,f,u,v,paint?.(p[1],0,out>0?1:0));});for(let k=2;k<n;k++)m.i.push(o,flip?o+k-1:o+k,flip?o+k:o+k-1);}
  return m.done();
}
/** A field stone: a rounded body cut by a few chance planes, as frost and water leave it. It stands on y 0 and reaches a
 * hand below. */
export function boulder(w:number,h:number,d:number,random:()=>number,sides=9,rings=4){
  const cuts=Array.from({length:7},()=>{const a=random()*Math.PI*2,y=random()*1.1-.15,l=Math.hypot(1,y);return [Math.cos(a)/l,y/l,Math.sin(a)/l,.70+.24*random()] as const;}),m=new Mesh();
  // A crooked top reads as a stone, a level one as a cushion.
  const tip=(random()-.5)*.36,tilt=(random()-.5)*.36;
  for(let i=0;i<=rings;i++)for(let k=0;k<=sides;k++){
    const e=(i/rings)*Math.PI*.62,a=(k%sides)/sides*Math.PI*2+i*.21,v:V3=[Math.cos(a)*Math.sin(e),Math.cos(e),Math.sin(a)*Math.sin(e)];let r=1;
    for(const [x,y,z,o] of cuts){const q=v[0]*x+v[1]*y+v[2]*z;if(q>.05)r=Math.min(r,o/q);}
    m.at([(v[0]*r+tip*Math.max(0,v[1])*.5)*w/2,Math.max(0,v[1]*r)*h-(v[1]<0?.12:0),(v[2]*r+tilt*Math.max(0,v[1])*.5)*d/2],[0,1,0],0,0);
    if(i&&k<sides){const o=i*(sides+1)+k,p=o-sides-1;if(i>1)m.i.push(p,p+1,o);m.i.push(p+1,o+1,o);}
  }
  // Some stones come out a little low: the measure is the finished height.
  let top=0;for(let i=1;i<m.p.length;i+=3)top=Math.max(top,m.p[i]);for(let i=1;i<m.p.length;i+=3)if(m.p[i]>0)m.p[i]*=h/top;
  const g=m.done(false).toNonIndexed();g.computeVertexNormals();return g;
}
/** A turned body about an upright axis, flattened to `deep` of its breadth. */
export function turned(profile:readonly (readonly [r:number,y:number])[],sides:number,deep=1){const g=new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),sides);
  // Where the outline meets its axis every second triangle has no area.
  const p=g.getAttribute('position'),i=g.index!,same=(a:number,b:number)=>Math.hypot(p.getX(a)-p.getX(b),p.getY(a)-p.getY(b),p.getZ(a)-p.getZ(b))<1e-6,kept:number[]=[];
  for(let k=0;k<i.count;k+=3){const a=i.getX(k),b=i.getX(k+1),c=i.getX(k+2);if(!same(a,b)&&!same(b,c)&&!same(a,c))kept.push(a,b,c);}
  g.setIndex(kept);
  if(deep!==1){g.scale(1,1,deep);g.computeVertexNormals();}return g;}
/** Paints a finished body for `outdoorTimber`. */
export function dyed(g:THREE.BufferGeometry,paint:Paint){const p=g.getAttribute('position'),n=g.getAttribute('normal');g.setAttribute('color',new THREE.Float32BufferAttribute(Array.from({length:p.count},(_,i)=>paint(p.getY(i),n.getY(i),0).map(v=>v*PALE)).flat(),3));return g;}
/** A strip of paper or cloth seen from both sides, from its upper edge downwards. */
export function strip(line:readonly V3[],aside:V3){
  const m=new Mesh();for(const face of [1,-1])line.forEach((q,i)=>{
    const t=sub(line[Math.min(line.length-1,i+1)],line[Math.max(0,i-1)]),n=unit(cross(aside,t)),f:V3=[n[0]*face,n[1]*face,n[2]*face];
    const a=m.at([q[0]-aside[0],q[1]-aside[1],q[2]-aside[2]],f,.2,.2+i*.1),b=m.at([q[0]+aside[0],q[1]+aside[1],q[2]+aside[2]],f,.26,.2+i*.1);if(i)m.i.push(...(face>0?[a-2,b-2,b,a-2,b,a]:[a-2,b,b-2,a-2,a,b]));
  });
  return m.done();
}
/** A line that hangs between two points, `sag` metres deep in the middle. */
export const slack=(a:V3,b:V3,sag:number,steps:number):V3[]=>Array.from({length:steps+1},(_,i)=>{const t=i/steps,p=mix(a,b,t);return [p[0],p[1]-sag*4*t*(1-t),p[2]] as V3;});
/** Turns about the upright axis and moves: the way everything here is set down. */
export const set=(g:THREE.BufferGeometry,x:number,y:number,z:number,yaw=0)=>g.rotateY(yaw).translate(x,y,z);
