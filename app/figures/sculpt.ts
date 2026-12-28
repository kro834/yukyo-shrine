import * as THREE from 'three';

/** Builds one skinned figure out of swept surfaces. Everything lands in a single geometry for a single material, so a
 * figure costs one draw call however many parts it has. Units are metres, y is up, the figure faces +z and stands on y=0.
 * Bones have no rest rotation: turning any bone about x nods it forward, about y turns it left, about z tips it. */
export type Vec=readonly [number,number,number];
/** What a patch of surface is made of. `color` is an sRGB hex; everything else runs 0…1. `cavity` 0 is a hole that returns
 * no light at all. `weave` brings in the photographed linen, `grain` the fibres along the figure's height (hair, straw, bamboo up to .45) and beyond that the hairline cracks of old wood and lacquer.
 * `wet` darkens and glosses. `ember` glows faintly and belongs to the two final pursuers only. `mottle` is uneven dirt.
 * `slip` makes every net a written slip of paper of its own, which falls off once the figure has shed that share, 0…1. */
export type Stuff={color:string;rough:number;metal?:number;ember?:number;weave?:number;grain?:number;wet?:number;cavity?:number;mottle?:number;slip?:number};
/** Bone names with weights; they need not add up to one. */
export type Weights=readonly (readonly [string,number])[];
export type Bind=string|Weights|((p:THREE.Vector3,u:number,v:number)=>string|Weights);
type Shade=(p:THREE.Vector3,u:number,v:number)=>number;
export type Layer=readonly [Stuff,Shade];
export type Skin={stuff:Stuff;bind:Bind;
 /** Brightness factor per point: soil towards a hem, shadow under a brim. */
 shade?:Shade;
 /** Blends towards a second material by 0…1: mud creeping up, lacquer worn to wood, a lining. Several blends lie on top of each other in order: soaked hem, dried tide line, dust. */
 blend?:Layer|readonly Layer[];
 /** Scales the baked occlusion, 1 by default. */
 occlusion?:number};
export type Net={nu:number;nv:number;at:(u:number,v:number,out:THREE.Vector3)=>void;closed?:boolean;flip?:boolean;cut?:(u:number,v:number)=>boolean;ends?:readonly [boolean,boolean];exact?:boolean}&Skin;
export type Folds={depth:number;count?:number;seed?:number;/** Folds fade out towards v=0 or v=1. */from?:number;to?:number;twist?:number;sharp?:number};
export type Ring={at:Vec;rx:number;rz?:number;/** Turns the section about its axis. */turn?:number;/** 1 is an ellipse, towards 0 a box. */round?:number};

const clamp=(x:number,a=0,b=1)=>x<a?a:x>b?b:x;
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
export const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
/** Small repeatable random numbers for placing strands, tears and dents. */
export function dice(seed:number){let s=(seed*2654435761+12345)>>>0;return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^s>>>15,s|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}
const hash3=(x:number,y:number,z:number)=>{let h=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(z,2147483647)|0;h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967295;};
/** Value noise, 0…1. */
export function noise(x:number,y:number,z=0){
 const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);let a=x-i,b=y-j,c=z-k;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);
 return mix(mix(mix(hash3(i,j,k),hash3(i+1,j,k),a),mix(hash3(i,j+1,k),hash3(i+1,j+1,k),a),b),mix(mix(hash3(i,j,k+1),hash3(i+1,j,k+1),a),mix(hash3(i,j+1,k+1),hash3(i+1,j+1,k+1),a),b),c);
}
/** Cloth fold profile around an angle: broad rounded pipes with narrow valleys, unevenly spaced. 0 on a crest, 1 in a valley. */
export function pleat(angle:number,v:number,f:Folds){
 const seed=f.seed??1,n=f.count??9,a=angle+(f.twist??0)*v,warp=.55*Math.sin(a*2+seed*1.7)/n*1.6+.5*Math.sin(a*3-seed*2.3)/n;
 const one=Math.abs(Math.sin((a+warp)*n/2+seed)),two=Math.abs(Math.sin((a-warp*.7)*(n*.5+1.5|0)/1+seed*3.1+v*.8));
 return clamp(.68*(1-one**(f.sharp??.7))+.32*(1-two**.8));
}
/** Shape-preserving interpolation of a list of numbers at a fractional index. */
function curve(values:ArrayLike<number>,stops:ArrayLike<number>,t:number){
 const n=values.length;if(n===1)return values[0];let i=0;while(i<n-2&&t>stops[i+1])i++;
 const h=stops[i+1]-stops[i]||1e-6,q=clamp((t-stops[i])/h),slope=(k:number)=>(values[k+1]-values[k])/(stops[k+1]-stops[k]||1e-6);
 const tangent=(k:number)=>{if(k===0)return slope(0);if(k===n-1)return slope(n-2);const a=slope(k-1),b=slope(k);if(a*b<=0)return 0;const h0=stops[k]-stops[k-1],h1=stops[k+1]-stops[k];return 3*(h0+h1)/((2*h1+h0)/a+(h1+2*h0)/b);};
 const a=values[i],b=values[i+1],m0=tangent(i)*h,m1=tangent(i+1)*h,q2=q*q,q3=q2*q;return (2*q3-3*q2+1)*a+(q3-2*q2+q)*m0+(-2*q3+3*q2)*b+(q3-q2)*m1;
}
type Material={r:number;g:number;b:number;cavity:number;rough:number;metal:number;weave:number;grain:number;mottle:number};
const material=(s:Stuff):Material=>{
 const c=new THREE.Color(s.color),wet=s.wet??0,dark=1-.45*wet;
 return {r:c.r*dark,g:c.g*dark,b:c.b*dark,cavity:s.cavity??1,rough:mix(s.rough,.16,wet*.85),metal:s.ember?.5+.5*s.ember:(s.metal??0)*.5,weave:(s.weave??0)*(1-.5*wet),grain:s.grain??0,mottle:s.mottle??0};
};
type Coat=readonly [Material,Shade];
const many=(blend:Skin['blend']):readonly Layer[]=>!blend?.length?[]:Array.isArray(blend[0])?blend as readonly Layer[]:[blend as Layer];
const coats=(blend:Skin['blend']):readonly Coat[]=>many(blend).map(([stuff,shade])=>[material(stuff),shade]);
const CHANNELS=['r','g','b','cavity','rough','metal','weave','grain','mottle'] as const,now:Material={r:0,g:0,b:0,cavity:1,rough:1,metal:0,weave:0,grain:0,mottle:0};
const A=new THREE.Vector3(),B=new THREE.Vector3(),C=new THREE.Vector3(),D=new THREE.Vector3(),E=new THREE.Vector3(),T=new THREE.Vector3(),TURN=new THREE.Quaternion();

/** Points of a net between two pauses of a figure that is built in slices. */
const SLICE=400;
export class Sculpt{
 readonly names:string[]=[];readonly parents:number[]=[];readonly joints:THREE.Vector3[]=[];
 private index=new Map<string,number>();
 private position:number[]=[];private normal:number[]=[];private uv:number[]=[];private tone:number[]=[];private trait:number[]=[];
 private skinIndex:number[]=[];private skinWeight:number[]=[];private triangles:number[]=[];private occlusion:number[]=[];
 /** Share of the full triangle count; phones build lighter figures from the same description. */
 readonly detail:number;private side:number;
 /** While a figure is built in slices its surfaces wait here, in the order in which they were asked for. */
 private waiting:Generator<void>[]|null=null;private spent=0;
 constructor(detail=1){this.detail=detail;this.side=Math.sqrt(detail);}
 private n(count:number,least=3){return Math.max(least,Math.round(count*this.side));}
 /** How many of `count` separate strands or blades to place at this detail. */
 many(count:number){return Math.max(1,Math.round(count*mix(1,this.detail,.8)));}
 get vertices(){this.catchUp();return this.position.length/3;}
 get faces(){this.catchUp();return this.triangles.length/3;}
 /** Whoever counts what is there needs everything that was asked for so far. */
 /** Everything asked for so far is made now: for a build that reads what an earlier surface has noted down. */
 catchUp(){const work=this.waiting;if(!work)return;this.waiting=null;for(const w of work)for(const _ of w);this.waiting=[];}
 private add(work:Generator<void>){if(this.waiting)this.waiting.push(work);else for(const _ of work);}
 /** True once enough points have been worked out since the last pause: some thousandths of a second. */
 private due(points:number){this.spent+=points;if(this.spent<SLICE)return false;this.spent=0;return true;}
 /** The same figure as `build()` followed by `geometry()`, with a pause every few milliseconds. The surfaces are only noted
  * while `build` runs; what makes them is worked off afterwards. */
 *slices(build:()=>void):Generator<void,THREE.BufferGeometry>{
  this.waiting=(globalThis as {figureSlices?:boolean}).figureSlices?[]:null;build();const work=this.waiting;this.waiting=null;yield;if(work)for(const w of work)yield* w;
  const g=yield* this.finish();return g;
 }
 /** Adds a joint at a point of the figure. Parents come first. */
 bone(name:string,parent:string|null,at:Vec){
  if(this.index.has(name))throw new Error('Bone '+name+' exists');const p=parent===null?-1:this.index.get(parent);if(p===undefined)throw new Error('No bone '+parent);
  this.index.set(name,this.names.length);this.names.push(name);this.parents.push(p);this.joints.push(new THREE.Vector3(...at));return name;
 }
 joint(name:string){return this.joints[this.index.get(name)!];}
 private weigh(bind:Bind,p:THREE.Vector3,u:number,v:number){
  const raw=typeof bind==='function'?bind(p,u,v):bind;
  if(typeof raw==='string'){const i=this.index.get(raw);if(i===undefined)throw new Error('No bone '+raw);this.skinIndex.push(i,0,0,0);this.skinWeight.push(255,0,0,0);return;}
  let list=raw.map(([name,w])=>{const i=this.index.get(name);if(i===undefined)throw new Error('No bone '+name);return [i,Math.max(0,w)] as [number,number];}).filter(x=>x[1]>1e-4).sort((a,b)=>b[1]-a[1]).slice(0,4);
  if(!list.length)list=[[this.index.get(raw[0][0])!,1]];
  const sum=list.reduce((s,x)=>s+x[1],0),q=list.map(x=>Math.round(x[1]/sum*255));q[0]+=255-q.reduce((a,b)=>a+b,0);
  for(let i=0;i<4;i++){this.skinIndex.push(list[i]?.[0]??0);this.skinWeight.push(q[i]??0);}
 }
 /** One vertex of a surface; returns its number. */
 private vertex(p:THREE.Vector3,n:THREE.Vector3,s:number,t:number,skin:Skin,base:Material,over:readonly Coat[],u:number,v:number){
  const id=this.position.length/3;this.position.push(p.x,p.y,p.z);this.normal.push(n.x,n.y,n.z);this.uv.push(s,t);
  let k=skin.shade?Math.max(0,skin.shade(p,u,v)):1;const m=Object.assign(now,base);for(const [coat,cover] of over){const q=clamp(cover(p,u,v));if(q>0)for(const c of CHANNELS)m[c]=mix(m[c],coat[c],q);}
  const mottle=m.mottle;if(mottle)k*=1-mottle*.75*smooth(.35,.75,.62*noise(p.x*7+3.1,p.y*5+1.7,p.z*7+9.2)+.38*noise(p.x*23,p.y*17,p.z*23));
  const enc=(x:number)=>Math.round(255*Math.sqrt(clamp(x)));
  this.tone.push(enc(m.r*k),enc(m.g*k),enc(m.b*k),Math.round(255*clamp(m.cavity)));
  this.trait.push(Math.round(255*clamp(m.rough,.04,1)),Math.round(255*clamp(m.metal)),Math.round(255*clamp(m.weave)),Math.round(255*clamp(m.grain)));
  this.occlusion.push(skin.occlusion??1);this.weigh(skin.bind,p,u,v);return id;
 }
 /** A rectangular net of points, `at(u,v)` for u and v in 0…1. With `closed` the two u edges are the same line.
  * `cut` removes squares: slits, tears, a front opening. The outer face is on the side of (dv × du); `flip` turns it over. */
 net(o:Net){this.add(this.weave(o));}
 private *weave(o:Net):Generator<void>{
  const nu=o.exact?o.nu:this.n(o.nu,o.closed?3:1),nv=o.exact?o.nv:this.n(o.nv,1),w=nu+1,points=new Float32Array(w*(nv+1)*3),normals=new Float32Array(points.length);
  for(let j=0;j<=nv;j++){for(let i=0;i<=nu;i++){o.at(o.closed&&i===nu?0:i/nu,j/nv,A);A.toArray(points,(j*w+i)*3);}if(this.due(w))yield;}
  let across=0,down=0;
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){
   const a=(j*w+i)*3,b=a+3,c=a+w*3,d=c+3;A.fromArray(points,a);B.fromArray(points,b);C.fromArray(points,c);D.fromArray(points,d);
   across+=A.distanceTo(B);down+=A.distanceTo(C);E.copy(B).sub(C);D.sub(A).cross(E);if(o.flip)D.negate();
   for(const k of [a,b,c,d]){normals[k]+=D.x;normals[k+1]+=D.y;normals[k+2]+=D.z;}
  }
  if(o.closed)for(let j=0;j<=nv;j++){const a=j*w*3,b=a+nu*3;for(let k=0;k<3;k++)normals[a+k]=normals[b+k]=normals[a+k]+normals[b+k];}
  const base=material(o.stuff),over=coats(o.blend),first=this.position.length/3,slip=o.stuff.slip,su=across/nv/.3,sv=down/nu/.3;
  // A slip carries its number and its hand of writing in the whole part of its coordinates; the shader reads them there.
  const s=slip===undefined?(u:number)=>u*su:(u:number)=>100+Math.round(63*clamp(slip))+.01+.98*u,t=slip===undefined?(v:number)=>v*sv:(v:number)=>first*7%16+.01+.98*v;
  for(let j=0;j<=nv;j++){for(let i=0;i<=nu;i++){const k=(j*w+i)*3;A.fromArray(points,k);B.fromArray(normals,k);if(B.lengthSq()<1e-16)B.set(0,1,0);B.normalize();this.vertex(A,B,s(i/nu),t(j/nv),o,base,over,i/nu,j/nv);}if(this.due(w))yield;}
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){
   if(o.cut?.((i+.5)/nu,(j+.5)/nv))continue;const a=first+j*w+i,b=a+1,c=a+w,d=c+1;
   if(o.flip)this.triangles.push(a,b,c,b,d,c);else this.triangles.push(a,c,b,b,c,d);
  }
  o.ends?.forEach((close,end)=>{if(!close)return;const j=end?nv:0;C.set(0,0,0);for(let i=0;i<nu;i++)C.add(A.fromArray(points,(j*w+i)*3));C.divideScalar(nu);
   A.fromArray(points,((end?nv-1:1)*w)*3);for(let i=1;i<nu;i++)A.add(D.fromArray(points,((end?nv-1:1)*w+i)*3));A.divideScalar(nu);B.copy(C).sub(A);if(B.lengthSq()<1e-12)B.set(0,end?1:-1,0);B.normalize();const face=B.clone(),centre=C.clone(),hub=this.vertex(centre,face,.5,.5,o,base,over,.5,end);let ring=0;
   for(let i=0;i<=nu;i++){A.fromArray(points,(j*w+i)*3);const id=this.vertex(A,B.fromArray(normals,(j*w+i)*3).normalize().add(face).normalize(),i/nu*su,end*sv,o,base,over,i/nu,end);if(!i)ring=id;}
   for(let i=0;i<nu;i++)if(!!end===!!o.flip)this.triangles.push(hub,ring+i,ring+i+1);else this.triangles.push(hub,ring+i+1,ring+i);
  });
 }
 /** Sweeps an elliptical section through `rings`. `level` keeps the sections horizontal (robes, torsos); otherwise they stand
  * across the path (limbs, tails, horns). `hem` lifts the first or last ring by a ragged amount. */
 loft(rings:readonly Ring[],o:{around?:number;steps?:number;level?:boolean;folds?:Folds;ends?:readonly [boolean,boolean];cut?:(u:number,v:number)=>boolean;push?:(p:THREE.Vector3,u:number,v:number)=>void;flip?:boolean}&Skin){
  const n=rings.length,stops=new Float64Array(n),get=(f:(r:Ring)=>number)=>Float64Array.from(rings,f),x=get(r=>r.at[0]),y=get(r=>r.at[1]),z=get(r=>r.at[2]),rx=get(r=>r.rx),rz=get(r=>r.rz??r.rx),turn=get(r=>r.turn??0),round=get(r=>r.round??1);
  for(let i=1;i<n;i++)stops[i]=stops[i-1]+Math.max(1e-4,Math.hypot(x[i]-x[i-1],y[i]-y[i-1],z[i]-z[i-1]));for(let i=1;i<n;i++)stops[i]/=stops[n-1];
  const steps=this.n(o.steps??(n-1)*4,n-1),frames:{o:THREE.Vector3;s:THREE.Vector3;f:THREE.Vector3}[]=[];let side=new THREE.Vector3(1,0,0),last:THREE.Vector3|null=null;
  const point=(t:number)=>new THREE.Vector3(curve(x,stops,t),curve(y,stops,t),curve(z,stops,t));
  for(let j=0;j<=steps;j++){const t=j/steps,origin=point(t);
   if(o.level){frames.push({o:origin,s:new THREE.Vector3(1,0,0),f:new THREE.Vector3(0,0,1)});continue;}
   const tangent=point(Math.min(1,t+.01)).sub(point(Math.max(0,t-.01))).normalize();
   if(!last){if(Math.abs(tangent.x)>.9)side.set(0,0,1);}else side.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(last,tangent));
   side=side.clone().addScaledVector(tangent,-side.dot(tangent)).normalize();last=tangent;frames.push({o:origin,s:side,f:side.clone().cross(tangent)});
  }
  // A level sweep that descends is wound the other way round.
  const up=o.level?y[n-1]>y[0]:true;
  this.net({nu:o.around??24,nv:steps,exact:false,closed:true,flip:up!==!!o.flip,ends:o.ends,cut:o.cut,stuff:o.stuff,bind:o.bind,shade:o.folds?(p,u,v)=>(o.shade?.(p,u,v)??1)*(1-Math.min(.5,o.folds!.depth*3.2)*pleat(u*Math.PI*2,v,o.folds!)*fade(o.folds!,v)):o.shade,blend:o.blend,occlusion:o.occlusion,at:(u,v,out)=>{
   const a=u*Math.PI*2+curve(turn,stops,v),e=curve(round,stops,v),p=mix(.35,1,e),si=Math.sin(a),co=Math.cos(a),k=o.folds?1-o.folds.depth*pleat(u*Math.PI*2,v,o.folds)*fade(o.folds,v):1;
   const sx=curve(rx,stops,v)*Math.sign(si)*Math.abs(si)**p*k,sz=curve(rz,stops,v)*Math.sign(co)*Math.abs(co)**p*k,q=v*steps,i=Math.min(steps-1,Math.floor(q)),f=q-i,F=frames[i],G=frames[i+1];
   out.copy(F.o).lerp(G.o,f).addScaledVector(T.copy(F.s).lerp(G.s,f),sx).addScaledVector(T.copy(F.f).lerp(G.f,f),sz);o.push?.(out,u,v);
  }});
 }
 /** A round member through points with a radius at each: arms, fingers, necks, branches. */
 limb(points:readonly Vec[],radii:readonly number[],o:{around?:number;steps?:number;flat?:number;ends?:readonly [boolean,boolean]}&Skin){
  this.loft(points.map((at,i)=>({at,rx:radii[Math.min(i,radii.length-1)],rz:radii[Math.min(i,radii.length-1)]*(o.flat??1)})),{around:o.around??10,steps:o.steps??(points.length-1)*4,ends:o.ends??[true,true],...skinOf(o)});
 }
 /** A tapering lock, blade or splinter with a three-sided section: hair, straw, twigs. Very cheap, solid from every side. */
 strand(points:readonly Vec[],from:number,to:number,o:{steps?:number;flat?:number}&Skin){
  const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),false,'centripetal'),steps=Math.max(1,Math.round((o.steps??points.length*2)*mix(1,this.side,.6))),flat=o.flat??.45,s=new THREE.Vector3(),f=new THREE.Vector3();
  const spots=Array.from({length:steps+1},(_,i)=>path.getPoint(i/steps)),dirs=spots.map((p,i)=>(spots[i+1]??p).clone().sub(spots[i-1]??p).normalize());
  // The section is carried along the path without twisting, so a gloss runs down the whole lock.
  s.set(dirs[0].z,0,-dirs[0].x);if(s.lengthSq()<1e-4)s.set(1,0,0);s.normalize();const sides=dirs.map((d,i)=>{if(i)s.applyQuaternion(TURN.setFromUnitVectors(dirs[i-1],d));return s.addScaledVector(d,-s.dot(d)).normalize().clone();});
  this.net({nu:3,nv:steps,exact:true,closed:true,...skinOf(o),at:(u,v,out)=>{const i=Math.round(v*steps),r=mix(from,to,v);f.crossVectors(dirs[i],sides[i]);const a=u*Math.PI*2;out.copy(spots[i]).addScaledVector(sides[i],Math.sin(a)*r).addScaledVector(f,Math.cos(a)*r*flat);}});
 }
 /** Rope with real lay: strands wind around the axis. */
 rope(points:readonly Vec[],radius:number,o:{lay?:number;strands?:number;around?:number;steps?:number;ends?:readonly [boolean,boolean]}&Skin){
  const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),false,'centripetal'),length=path.getLength(),n=o.strands??3,lay=o.lay??radius*5.5;
  const steps=o.steps??Math.min(90,Math.max(4,Math.round(length/(lay/4)))),frame=path.computeFrenetFrames(Math.max(1,this.n(steps,1)),false),spots=frame.tangents.map((_,i)=>path.getPointAt(i/(frame.tangents.length-1)));
  this.net({nu:this.n(o.around??n*3,5),nv:spots.length-1,exact:true,closed:true,flip:true,ends:o.ends??[true,true],...skinOf(o),shade:(p,u,v)=>(o.shade?.(p,u,v)??1)*(.55+.45*Math.abs(Math.cos((u*Math.PI*2-v*length/lay*Math.PI*2)*n/2))),at:(u,v,out)=>{
   const i=Math.round(v*(spots.length-1)),a=u*Math.PI*2,r=radius*(.80+.20*Math.abs(Math.cos((a-v*length/lay*Math.PI*2)*n/2)));out.copy(spots[i]).addScaledVector(frame.normals[i],Math.cos(a)*r).addScaledVector(frame.binormals[i],Math.sin(a)*r);}});
 }
 /** A thin strip of paper or cloth following points, `across` giving its width direction. Closed on both sides. */
 strip(points:readonly Vec[],width:number|((v:number)=>number),o:{across?:Vec;thick?:number;steps?:number;curl?:number;ragged?:number}&Skin){
  const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),false,'centripetal'),steps=this.n(o.steps??points.length*3,points.length-1),half=(o.thick??.003)/2,side=new THREE.Vector3(...(o.across??[1,0,0])).normalize(),n=new THREE.Vector3(),w=typeof width==='number'?()=>width:width;
  // Section: front edge to edge, then back again, so both faces are lit correctly.
  this.net({nu:6,nv:steps,exact:true,closed:true,ends:[true,true],...skinOf(o),at:(u,v,out)=>{
   const t=path.getTangent(v);n.crossVectors(side,t).normalize();const k=Math.round(u*6)%6,x=[-.5,0,.5,.5,0,-.5][k],back=k>2?-1:1,rag=o.ragged?1+o.ragged*(noise(v*19+7,k===0||k===5?3.3:8.1)-.5):1;
   path.getPoint(v,out);out.addScaledVector(side,x*w(v)*rag).addScaledVector(n,-back*half-(o.curl??0)*(1-4*x*x)*w(v));}});
 }
 /** A bevelled block: pegs, plates, clogs, beams. `turn` is an XYZ rotation about its centre. */
 slab(at:Vec,size:Vec,o:{bevel?:number;turn?:Vec}&Skin){this.add(this.block(at,size,o));}
 private *block(at:Vec,size:Vec,o:{bevel?:number;turn?:Vec}&Skin):Generator<void>{
  const b=Math.min(o.bevel??.004,size[0]*.45,size[1]*.45,size[2]*.45),h=size.map(s=>s/2),q=new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.turn??[0,0,0]))),base=material(o.stuff),over=coats(o.blend),origin=new THREE.Vector3(...at);
  const face=(corners:number[][],n:number[])=>{const normal=new THREE.Vector3(...n as [number,number,number]).normalize(),ids=corners.map((c,i)=>{const p=new THREE.Vector3(...c as [number,number,number]);const s=(Math.abs(normal.x)>.7?p.z:p.x)/.3,t=(Math.abs(normal.y)>.7?p.z:p.y)/.3;return this.vertex(p.applyQuaternion(q).add(origin),normal.clone().applyQuaternion(q),s,t,o,base,over,i&1,i>>1);});
   A.set(...corners[1] as [number,number,number]).sub(B.set(...corners[0] as [number,number,number]));C.set(...corners[2] as [number,number,number]).sub(B);const out=A.cross(C).dot(normal)>0;for(let i=1;i<ids.length-1;i++)if(out)this.triangles.push(ids[0],ids[i],ids[i+1]);else this.triangles.push(ids[0],ids[i+1],ids[i]);};
  for(let a=0;a<3;a++)for(const s of [-1,1]){const e=(a+1)%3,f=(a+2)%3,n=[0,0,0];n[a]=s;face([[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>{const c=[0,0,0];c[a]=s*h[a];c[e]=i*(h[e]-b);c[f]=j*(h[f]-b);return c;}),n);
   for(const t of [-1,1]){const m=[0,0,0];m[a]=s;m[e]=t;const c=(k:number,outer:boolean)=>{const p=[0,0,0];p[a]=s*(outer?h[a]:h[a]-b);p[e]=t*(outer?h[e]-b:h[e]);p[f]=k*(h[f]-b);return p;};face([c(-1,true),c(1,true),c(1,false),c(-1,false)],m);}}
  for(const i of [-1,1])for(const j of [-1,1])for(const k of [-1,1])face([[i*h[0],j*(h[1]-b),k*(h[2]-b)],[i*(h[0]-b),j*h[1],k*(h[2]-b)],[i*(h[0]-b),j*(h[1]-b),k*h[2]]],[i,j,k]);
  if(this.due(96))yield;
 }
 /** An ellipsoid, optionally reshaped point by point. */
 ball(at:Vec,r:Vec,o:{around?:number;steps?:number;push?:(p:THREE.Vector3)=>void;turn?:Vec}&Skin){
  const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.turn??[0,0,0])));
  this.net({nu:o.around??16,nv:o.steps??10,closed:true,flip:true,...skinOf(o),at:(u,v,out)=>{const a=u*Math.PI*2,b=(v-.5)*Math.PI,c=Math.cos(b);out.set(Math.sin(a)*c*r[0],Math.sin(b)*r[1],Math.cos(a)*c*r[2]).applyQuaternion(q);out.x+=at[0];out.y+=at[1];out.z+=at[2];o.push?.(out);}});
 }
 /** Bakes how much of the surroundings each point sees: folds, armpits, hood interiors and the undersides go dark on their own. */
 private *shadeCreases():Generator<void>{
  const p=this.position,n=this.normal,count=p.length/3,cell=.035,min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<p.length;i++){const k=i%3;if(p[i]<min[k])min[k]=p[i];if(p[i]>max[k])max[k]=p[i];}
  const nx=Math.ceil((max[0]-min[0])/cell)+3,ny=Math.ceil((max[1]-min[1])/cell)+3,nz=Math.ceil((max[2]-min[2])/cell)+3,grid=new Uint8Array(nx*ny*nz);
  const mark=(x:number,y:number,z:number)=>{grid[Math.floor((x-min[0])/cell+1)+nx*(Math.floor((y-min[1])/cell+1)+ny*Math.floor((z-min[2])/cell+1))]=1;};
  for(let i=0;i<p.length;i+=3)mark(p[i],p[i+1],p[i+2]);
  const t=this.triangles;for(let i=0;i<t.length;i+=3){const a=t[i]*3,b=t[i+1]*3,c=t[i+2]*3;mark((p[a]+p[b]+p[c])/3,(p[a+1]+p[b+1]+p[c+1])/3,(p[a+2]+p[b+2]+p[c+2])/3);mark((p[a]+p[b])/2,(p[a+1]+p[b+1])/2,(p[a+2]+p[b+2])/2);mark((p[c]+p[b])/2,(p[c+1]+p[b+1])/2,(p[c+2]+p[b+2])/2);}
  const dirs:number[][]=[];for(let i=0;i<26;i++){const y=1-(i+.5)/13,r=Math.sqrt(Math.max(0,1-y*y)),a=i*2.399963;dirs.push([Math.cos(a)*r,y,Math.sin(a)*r]);}
  const open=new Float32Array(count),reach=[.055,.09,.14,.21,.31];
  for(let i=0;i<count;i++){const x=p[i*3],y=p[i*3+1],z=p[i*3+2],a=n[i*3],b=n[i*3+1],c=n[i*3+2];let sum=0,got=0;
   for(const d of dirs){const w=d[0]*a+d[1]*b+d[2]*c;if(w<.18)continue;sum+=w;let light=1;for(const r of reach){const gx=Math.floor((x+a*.022+d[0]*r-min[0])/cell+1),gy=Math.floor((y+b*.022+d[1]*r-min[1])/cell+1),gz=Math.floor((z+c*.022+d[2]*r-min[2])/cell+1);if(gx<0||gy<0||gz<0||gx>=nx||gy>=ny||gz>=nz)break;if(grid[gx+nx*(gy+ny*gz)]){light=clamp((r-.05)/.40);break;}}got+=w*light;}
   open[i]=sum?got/sum:1;if(!(i%1500))yield;}
  // One relaxation over the mesh hides the voxel steps.
  const total=new Float32Array(count),links=new Float32Array(count);for(let i=0;i<t.length;i+=3)for(let k=0;k<3;k++){const a=t[i+k],b=t[i+(k+1)%3];total[a]+=open[b];total[b]+=open[a];links[a]++;links[b]++;}
  for(let i=0;i<count;i++){const v=links[i]?mix(open[i],total[i]/links[i],.6):open[i],o=this.occlusion[i];this.tone[i*4+3]=Math.round(this.tone[i*4+3]*mix(1,clamp(.10+1.02*v),clamp(o)));}
 }
 geometry(){let step;const work=this.finish();do step=work.next();while(!step.done);return step.value;}
 private *finish():Generator<void,THREE.BufferGeometry>{
  yield* this.shadeCreases();yield;const g=new THREE.BufferGeometry(),count=this.position.length/3,normals=new Int16Array(count*4);
  for(let i=0;i<count;i++)for(let k=0;k<3;k++)normals[i*4+k]=Math.round(32767*clamp(this.normal[i*3+k],-1,1));
  g.setAttribute('position',new THREE.Float32BufferAttribute(this.position,3));g.setAttribute('normal',new THREE.BufferAttribute(normals,4,true));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));
  g.setAttribute('tone',new THREE.BufferAttribute(new Uint8Array(this.tone),4,true));g.setAttribute('trait',new THREE.BufferAttribute(new Uint8Array(this.trait),4,true));
  g.setAttribute('skinIndex',new THREE.BufferAttribute(new Uint8Array(this.skinIndex),4));g.setAttribute('skinWeight',new THREE.BufferAttribute(new Uint8Array(this.skinWeight),4,true));
  g.setIndex(new THREE.BufferAttribute(count>65535?new Uint32Array(this.triangles):new Uint16Array(this.triangles),1));return g;
 }
}
const skinOf=(o:Skin):Skin=>({stuff:o.stuff,bind:o.bind,shade:o.shade,blend:o.blend,occlusion:o.occlusion});
const fade=(f:Folds,v:number)=>(f.from===undefined?1:smooth(0,f.from,v))*(f.to===undefined?1:1-smooth(f.to,1,v));

/** Weights that hand over from bone to bone along a height or a net coordinate. `stops` are the hand-over positions, one
 * fewer than the bones, `soft` is half the width of each blend. */
export function handOver(bones:readonly string[],stops:readonly number[],soft:number,by:'x'|'y'|'z'|'v'='y'):Bind{
 const down=stops.length>1&&stops[1]<stops[0];
 return (p,_u,v)=>{const x=by==='v'?v:p[by],out:[string,number][]=[];let rest=1;for(let i=0;i<stops.length;i++){const s=down?1-smooth(stops[i]-soft,stops[i]+soft,x):smooth(stops[i]-soft,stops[i]+soft,x);out.push([bones[i],rest*(1-s)]);rest*=s;}out.push([bones[stops.length],rest]);return out;};
}
/** Weights for cloth or hair that hangs around an axis from several chains. `chains[k]` lists a chain's bones downward and
 * `angles[k]` its bearing (0 faces +z, a quarter turn faces +x); `levels` are the heights at which each link begins. */
export function hang(anchor:string,chains:readonly (readonly string[])[],angles:readonly number[],levels:readonly number[],soft=.09,axis:readonly [number,number]=[0,0]):Bind{
 const TAU=Math.PI*2,wrap=(a:number)=>((a%TAU)+TAU)%TAU,order=angles.map((a,i)=>[wrap(a),i] as const).sort((a,b)=>a[0]-b[0]);
 return p=>{const a=wrap(Math.atan2(p.x-axis[0],p.z-axis[1]));let k=order.length-1;for(let i=0;i<order.length;i++)if(a>=order[i][0])k=i;if(a<order[0][0])k=order.length-1;
  const one=order[k],two=order[(k+1)%order.length],span=wrap(two[0]-one[0])||TAU,t=smooth(0,1,wrap(a-one[0])/span),out:[string,number][]=[];let rest=1;const share:number[]=[];
  for(let i=0;i<levels.length;i++){const s=1-smooth(levels[i]-soft,levels[i]+soft,p.y);share.push(rest*(1-s));rest*=s;}share.push(rest);
  out.push([anchor,share[0]]);for(let i=0;i<levels.length;i++){out.push([chains[one[1]][Math.min(i,chains[one[1]].length-1)],share[i+1]*(1-t)],[chains[two[1]][Math.min(i,chains[two[1]].length-1)],share[i+1]*t]);}
  return out;};
}
