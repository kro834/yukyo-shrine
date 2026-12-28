import * as THREE from 'three';
import type {Sculpt} from './sculpt.ts';
import type {Frame} from './figure.ts';
import type {Rig} from './rig.ts';

/** How any body passes under a floor or a lintel that it does not fit under. It works on the finished pose, whatever that is: the
 * hips sink and go back, everything above them leans forward joint by joint, hats, bells and boxes with the part they sit on,
 * knees fold and spread, hands go down to the floor. How far it leans follows from what is highest about it at the moment. */
/** Metres that no part of a fully bent body rises above: a hand's breadth under the lowest lintel of the house. */
export const BENT=1.03;
const /** Heights measured on each bone. */RAYS:readonly THREE.Vector3[]=[[1,1,1],[-1,1,1],[1,-1,1],[1,1,-1],[-1,-1,1],[-1,1,-1],[1,-1,-1],[-1,-1,-1],[0,1,0],[0,-1,0],[0,.8,1.2],[0,.8,-1.2]].map(([x,y,z])=>new THREE.Vector3(x,y,z)),MOST=1.65,LEAST=.45;
const clamp=(x:number,a=0,b=1)=>x<a?a:x>b?b:x,mix=(a:number,b:number,t:number)=>a+(b-a)*t,smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
/** The outermost points of every bone's share of the surface, relative to its joint, twelve for each; NaN where a bone carries nothing. */
export function outline(s:Sculpt,g:THREE.BufferGeometry){
 const n=s.names.length,out=new Float32Array(n*RAYS.length*3).fill(NaN),best=new Float32Array(n*RAYS.length).fill(-Infinity),p=g.getAttribute('position').array,index=g.getAttribute('skinIndex').array,weight=g.getAttribute('skinWeight').array;
 for(let i=0;i<p.length/3;i++)for(let c=0;c<4;c++){
  if(weight[i*4+c]<90)continue;const b=index[i*4+c],j=s.joints[b],x=p[i*3]-j.x,y=p[i*3+1]-j.y,z=p[i*3+2]-j.z;
  for(let r=0;r<RAYS.length;r++){const d=RAYS[r],k=b*RAYS.length+r,far=x*d.x+y*d.y+z*d.z;if(far>best[k]){best[k]=far;out[k*3]=x;out[k*3+1]=y;out[k*3+2]=z;}}
 }
 return out;
}
/** What a bone does when the back bends. FIXED lies on the floor and stays; LEG and what hangs on it follows the footfalls; ARM goes
 * for the floor; every other bone rides on the one that `on` names. */
const RIDES=0,FIXED=1,LEG=2,ARM=3;
type Reach={name:string;upper:number;lower:number;end:number;target:THREE.Vector3;hold:THREE.Quaternion;pole:THREE.Vector3;side:number};
const at=new THREE.Vector3(),spot=new THREE.Vector3(),q1=new THREE.Quaternion(),q2=new THREE.Quaternion(),lean=new THREE.Quaternion(),EAST=new THREE.Vector3(1,0,0);

export class Bend{
 private rig:Rig;private points:Float32Array;private part:Uint8Array;private on:Int16Array;/** Order in which bones are carried along: whatever carries comes first. */private order:number[]=[];
 /** Share of the whole lean that a joint adds, for bones of the trunk, and whether one hangs and may not go through the floor. */private adds:Float32Array;private hangs:Uint8Array;private first=-1;private hips=0;private tall=0;private legs:Reach[]=[];private arms:Reach[]=[];
 /** Each bone's motion in the plane of the bend: an angle and a shift that take the straight body to the bent one. */private angle:Float32Array;private dy:Float32Array;private dz:Float32Array;
 constructor(rig:Rig,points:Float32Array){
  this.rig=rig;this.points=points;const n=rig.names.length,parents=rig.parentage,y=(i:number)=>rig.rested(i).y;this.part=new Uint8Array(n);this.on=new Int16Array(n).fill(-1);this.adds=new Float32Array(n);this.hangs=new Uint8Array(n);this.angle=new Float32Array(n);this.dy=new Float32Array(n);this.dz=new Float32Array(n);
  for(const l of rig.joined()){const r:Reach={...l,target:new THREE.Vector3(),hold:new THREE.Quaternion(),pole:new THREE.Vector3(),side:rig.rested(l.end).x<0?-1:1};if(l.name.startsWith('leg')){this.legs.push(r);this.part[l.upper]=LEG;}else{this.arms.push(r);this.part[l.upper]=ARM;}}
  this.hips=this.legs.length?y(this.legs[0].upper):.45;for(let i=0;i<n;i++)this.tall=Math.max(this.tall,y(i)+this.high(i));
  // What a bone rides on: its parent, or, when it stands on the floor by itself, the highest part of the trunk below it.
  const free=(i:number)=>parents[i]<0||y(parents[i])<.12,low=this.hips*.75,trunk:number[]=[];
  for(let i=0;i<n;i++)if(!this.part[i]){const p=parents[i];if(free(i)?y(i)<low:this.part[p])this.part[i]=free(i)?FIXED:this.part[p];}
  const ride=[...Array(n).keys()].filter(i=>!this.part[i]||parents[i]<0||this.part[parents[i]]===FIXED||!this.part[parents[i]]).filter(i=>this.part[i]!==FIXED).sort((a,b)=>y(a)-y(b)||a-b);
  const placed=new Set<number>(),place=(i:number)=>{
   if(placed.has(i))return;const p=parents[i];if(free(i)){for(const t of trunk)if(y(t)<y(i)-.02&&(this.on[i]<0||y(t)>=y(this.on[i])))this.on[i]=t;}else{place(p);this.on[i]=p;}
   placed.add(i);this.order.push(i);if(this.part[i])return;
   const j=rig.rested(i),up=this.on[i]<0||Math.abs(j.x)<.08&&y(i)>y(this.on[i])+.02&&this.high(i)>=-this.deep(i)&&!rig.loose(i);if(up){trunk.push(i);if(this.on[i]<0&&this.first<0)this.first=i;}
   this.adds[i]=up?this.share(y(i))-(this.on[i]<0?0:this.share(y(this.on[i]))):0;this.hangs[i]=up||rig.loose(i)?0:1;
  };
  for(const i of ride)place(i);
 }
 /** How much of the lean is reached at a height of the resting body: a good third in the hips, all of it below the shoulders. */
 private share(y:number){return mix(.42,1,smooth(0,.42,y-this.hips));}
 private high(i:number){let y=-Infinity;for(let r=0;r<RAYS.length;r++){const v=this.points[(i*RAYS.length+r)*3+1];if(v>y)y=v;}return y;}
 private deep(i:number){let y=Infinity;for(let r=0;r<RAYS.length;r++){const v=this.points[(i*RAYS.length+r)*3+1];if(v<y)y=v;}return y;}
 /** Highest or lowest point of a bone after its part of the bend. */
 private edge(i:number,way:1|-1){
  const m=this.rig.frames[i].elements,c=Math.cos(this.angle[i]),s=Math.sin(this.angle[i]),a=c*m[1]-s*m[2],b=c*m[5]-s*m[6],d=c*m[9]-s*m[10],y=c*m[13]-s*m[14]+this.dy[i],p=this.points;let best=-Infinity;
  for(let k=i*RAYS.length*3,end=k+RAYS.length*3;k<end;k+=3){const v=way*(a*p[k]+b*p[k+1]+d*p[k+2]);if(v>best)best=v;}return best===-Infinity?NaN:y+way*best;
 }
 /** Turns bone `i` by `more` about its own joint, wherever its carrier has taken that. */
 private hinge(i:number,by:number,more:number){
  const a=by<0?0:this.angle[by],m=this.rig.frames[i].elements,y=m[13],z=m[14],c=Math.cos(a),s=Math.sin(a),ny=c*y-s*z+(by<0?0:this.dy[by]),nz=s*y+c*z+(by<0?0:this.dz[by]),b=a+more,c2=Math.cos(b),s2=Math.sin(b);
  this.angle[i]=b;this.dy[i]=ny-(c2*y-s2*z);this.dz[i]=nz-(s2*y+c2*z);
 }
 /** Leans the trunk by `whole`, its first joint moved by `down` and `back`; returns how high the body then is. */
 private bow(whole:number,down:number,back:number){
  let top=-Infinity;for(const i of this.order){if(this.part[i]===LEG)continue;const by=this.on[i];this.hinge(i,by,whole*this.adds[i]);if(by<0){this.dy[i]-=down;this.dz[i]-=back;}
   if(this.part[i]===RIDES&&!this.rig.loose(i)){const y=this.edge(i,1);if(y>top)top=y;}}return top;
 }
 /** Bends the solved pose by `share`, 0…1. `size` is the scale of the figure. */
 apply(f:Frame,share:number,size:number){
  const r=this.rig,frames=r.frames,most=BENT/size;if(this.first<0||this.tall<most)return;
  for(const l of this.legs)this.note(l);for(const l of this.arms)this.note(l);
  // Who lies or squats already has nothing to bend.
  const top=this.bow(0,0,0),k=share*smooth(0,.30,top-most);if(k<=0)return;
  // The hips sink as far as knees can fold, and go back as far as the feet let them.
  const hip=frames[this.legs.length?this.legs[0].upper:this.first].elements[13],legs=this.legs.length>0,sunk=legs?Math.min(hip,clamp(this.hips*.5,.40,.60)):hip;let back=legs?.30:0;
  for(const l of this.legs){const span=(r.span(l.name)*.97)**2-(sunk-l.target.y)**2;back=Math.min(back,Math.max(0,Math.sqrt(Math.max(0,span))-Math.max(0,l.target.z)));}
  // As upright as the ceiling allows.
  let a=LEAST,b=MOST;if(this.bow(a,hip-sunk,back)>most){for(let i=0;i<7;i++){const m=(a+b)/2;if(this.bow(m,hip-sunk,back)>most)a=m;else b=m;}}else b=a;
  const over=Math.max(0,this.bow(b,hip-sunk,back)-most);this.bow(b*k,(hip-sunk+over)*k,back*k);
  // Whatever hangs from the trunk without a will of its own lies down on the floor instead of going through it.
  for(const i of this.order){if(!this.hangs[i]||this.part[i])continue;const by=this.on[i];this.hinge(i,by,0);if(!(this.edge(i,-1)<.012))continue;
   const way=r.rested(i).z>.03?-1:1;let lo=0,hi=2.4;for(let n=0;n<7;n++){const m=(lo+hi)/2;this.hinge(i,by,way*m);if(this.edge(i,-1)<.012)lo=m;else hi=m;}this.hinge(i,by,way*hi*Math.min(1,k*3));}
  this.write();r.solve();
  for(const l of this.legs)this.fold(l,k);for(const l of this.arms)this.stoop(f,l,k);
 }
 /** Where a limb ends now, and which way its middle joint stands out. */
 private note(l:Reach){
  const fr=this.rig.frames;l.target.setFromMatrixPosition(fr[l.end]);l.hold.setFromRotationMatrix(fr[l.end]);at.setFromMatrixPosition(fr[l.upper]);spot.setFromMatrixPosition(fr[l.lower]).sub(at);const n=l.pole.copy(l.target).sub(at).normalize();l.pole.multiplyScalar(-spot.dot(n)).add(spot);
  if(l.pole.lengthSq()<1e-5)l.pole.set(0,0,this.kneeBack(l)?-1:1);l.pole.normalize();
 }
 private kneeBack(l:Reach){return this.rig.rested(l.lower).z<(this.rig.rested(l.upper).z+this.rig.rested(l.end).z)/2-.05;}
 private fold(l:Reach,k:number){l.pole.lerp(spot.set(l.side*.75,.1,this.kneeBack(l)?-1:1).normalize(),k);this.rig.reach(l.name,l.target,l.pole,l.hold);}
 /** Hands hover a finger's breadth above the floor under the shoulders and feel their way, each with the opposite foot. */
 private stoop(f:Frame,l:Reach,k:number){
  const r=this.rig,span=r.span(l.name),step=f.stride.wave(1,l.side>0?0:.5),low=l.side>0?.25:.75,lift=Math.max(0,f.stride.wave(1,low));at.setFromMatrixPosition(r.frames[l.upper]);
  l.target.setFromMatrixPosition(r.frames[l.end]).lerp(spot.set(at.x+l.side*.06,Math.max(-this.deep(l.end)+.06+.05*lift,at.y-span*.96),at.z+.12+.15*step),k);
  l.pole.set(l.side,.1,-.7).normalize();r.reach(l.name,l.target,l.pole);
 }
 /** Bones keep their place in the tree: what they have gained over their parent is all that is written. */
 private write(){
  const r=this.rig,parents=r.parentage;
  for(const i of this.order){
   const p=parents[i],bone=r.bones[i],moved=p<0||this.part[p]===FIXED;if(this.part[i]===LEG&&!moved)continue;const m=r.frames[i].elements,by=this.part[i]===LEG?this.on[i]:i;
   const a=by<0?0:this.angle[by],own=p>=0&&!moved?a-this.angle[p]:a;if(!moved&&Math.abs(own)<1e-6)continue;const c=Math.cos(a),s=Math.sin(a),dy=by<0?0:this.dy[by],dz=by<0?0:this.dz[by];
   at.set(m[12],c*m[13]-s*m[14]+dy,s*m[13]+c*m[14]+dz);q1.setFromRotationMatrix(r.frames[i]);
   if(moved){q1.premultiply(lean.setFromAxisAngle(EAST,a));if(p>=0){q2.setFromRotationMatrix(r.frames[p]).invert();spot.setFromMatrixPosition(r.frames[p]);at.sub(spot).applyQuaternion(q2);q1.premultiply(q2);}bone.position.copy(at);bone.quaternion.copy(q1);}
   else{q2.setFromRotationMatrix(r.frames[p]).invert();bone.quaternion.copy(q2.multiply(lean.setFromAxisAngle(EAST,own)).multiply(q1));}
  }
 }
}
