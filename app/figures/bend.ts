import * as THREE from 'three';
import type {Sculpt} from './sculpt.ts';
import type {Frame} from './figure.ts';
import type {Rig} from './rig.ts';

/** How any body passes under a floor or a lintel that it does not fit under. It works on the finished pose, whatever that is: the
 * hips sink and go back, everything above them leans forward joint by joint, hats, bells and boxes with the part they sit on,
 * knees fold and spread, hands go down to the floor. How far it leans follows from what is highest about it at the moment. */
/** Metres that no part of a fully bent body rises above: a hand's breadth under the lowest lintel of the house. */
export const BENT=1.01;
const /** Directions in which the farthest point of every bone is known: its height comes from them. Sixteen lie in the plane in which a back bends;
 * a part that has turned aside, like the storeys of a house gone askew, is asked for the sixteen nearest to that plane out of eight such rings. */
 RING=16,TURNS=8,RAYS:readonly THREE.Vector3[]=Array.from({length:RING*TURNS},(_,i)=>{const a=i%RING*Math.PI*2/RING,t=Math.floor(i/RING)*Math.PI/TURNS;return new THREE.Vector3(Math.sin(a)*Math.sin(t),Math.cos(a),Math.sin(a)*Math.cos(t));}),MOST=1.65,LEAST=.45;
const clamp=(x:number,a=0,b=1)=>x<a?a:x>b?b:x,mix=(a:number,b:number,t:number)=>a+(b-a)*t,smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
/** The outermost points of every bone's share of the surface, relative to its joint, one for every direction; NaN where a bone carries nothing. */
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
type Reach={name:string;upper:number;lower:number;end:number;/** How far a hand hangs below its wrist. */hang:number;target:THREE.Vector3;hold:THREE.Quaternion;pole:THREE.Vector3;side:number};
const at=new THREE.Vector3(),spot=new THREE.Vector3(),q1=new THREE.Quaternion(),q2=new THREE.Quaternion(),lean=new THREE.Quaternion(),EAST=new THREE.Vector3(1,0,0);

export class Bend{
 private rig:Rig;private points:Float32Array;/** The ring of directions that lies in the plane of the bend, for every bone as it is turned now. */private ring:Uint8Array;private part:Uint8Array;private on:Int16Array;/** Order in which bones are carried along: whatever carries comes first. */private order:number[]=[];
 /** Share of the whole lean that a joint adds, for bones of the trunk, and whether one hangs and may not go through the floor. */private adds:Float32Array;private hangs:Uint8Array;/** The link that hangs from a hanging bone, or -1. */private next:Int16Array;private low=0;/** How far it bent in this picture, 0…1. */share=0;private first=-1;/** The bone between the shoulders. */private chest=-1;private hips=0;/** Length of a thigh: folded knees stand that much above the hips. */private thigh=0;private tall=0;private legs:Reach[]=[];private arms:Reach[]=[];
 /** Each bone's motion in the plane of the bend: an angle and a shift that take the straight body to the bent one. */private angle:Float32Array;private dy:Float32Array;private dz:Float32Array;
 /** `carries`: the kind itself sees to what stands beside its body, a staff for example. */
 constructor(rig:Rig,points:Float32Array,carries=false){
  this.rig=rig;this.points=points;const n=rig.names.length,parents=rig.parentage,y=(i:number)=>rig.rested(i).y;this.part=new Uint8Array(n);this.ring=new Uint8Array(n);this.on=new Int16Array(n).fill(-1);this.adds=new Float32Array(n);this.hangs=new Uint8Array(n);this.next=new Int16Array(n).fill(-1);this.angle=new Float32Array(n);this.dy=new Float32Array(n);this.dz=new Float32Array(n);
  for(const l of rig.joined()){const r:Reach={...l,hang:0,target:new THREE.Vector3(),hold:new THREE.Quaternion(),pole:new THREE.Vector3(),side:rig.rested(l.end).x<0?-1:1};if(l.name.startsWith('leg')){this.legs.push(r);this.part[l.upper]=LEG;}else{this.arms.push(r);this.part[l.upper]=ARM;}}
  this.hips=this.legs.length?y(this.legs[0].upper):.45;if(this.legs.length)this.thigh=rig.rested(this.legs[0].upper).distanceTo(rig.rested(this.legs[0].lower));for(let i=0;i<n;i++)this.tall=Math.max(this.tall,y(i)+this.high(i));
  // What a bone rides on: its parent, or, when it stands on the floor by itself, the highest part of the trunk below it.
  const free=(i:number)=>parents[i]<0||y(parents[i])<.12,low=this.hips*.75,trunk:number[]=[];
  for(let i=0;i<n;i++)if(!this.part[i]){const p=parents[i];if(free(i)?y(i)<low:this.part[p])this.part[i]=free(i)?FIXED:this.part[p];}
  const ride=[...Array(n).keys()].filter(i=>!this.part[i]||parents[i]<0||this.part[parents[i]]===FIXED||!this.part[parents[i]]).filter(i=>this.part[i]!==FIXED).sort((a,b)=>y(a)-y(b)||a-b);
  const placed=new Set<number>(),place=(i:number)=>{
   if(placed.has(i))return;const p=parents[i];if(free(i)){for(const t of trunk)if(y(t)<y(i)-.02&&(this.on[i]<0||y(t)>=y(this.on[i])))this.on[i]=t;}else{place(p);this.on[i]=p;}
   placed.add(i);this.order.push(i);if(this.part[i])return;
   const j=rig.rested(i),up=this.on[i]<0||Math.abs(j.x)<.08&&y(i)>y(this.on[i])+.02&&this.high(i)>=-this.deep(i)&&!rig.loose(i);if(up){trunk.push(i);if(this.on[i]<0&&this.first<0)this.first=i;}
   this.adds[i]=up?this.lean(y(i))-(this.on[i]<0?0:this.lean(y(this.on[i]))):0;this.hangs[i]=up||carries&&free(i)||rig.loose(i)?0:1;if(this.hangs[i]&&this.on[i]>=0&&this.hangs[this.on[i]])this.next[this.on[i]]=i;
  };
  for(const i of ride)place(i);
  for(const t of trunk)if(this.chest<0||y(this.chest)<this.hips+.42&&y(t)>y(this.chest))this.chest=t;
  for(const l of this.arms)for(let i=l.end;i<n;i++){let p=i;while(p>l.end)p=parents[p];if(p===l.end&&!rig.loose(i))l.hang=Math.max(l.hang,y(l.end)-y(i)-this.deep(i));}
 }
 /** How much of the lean is reached at a height of the resting body: a good third in the hips, all of it below the shoulders.
  * Whoever has no legs is a column, whose foot stays flat on the floor. */
 private lean(y:number){return this.legs.length?mix(.42,1,smooth(0,.42,y-this.hips)):smooth(-.05,.42,y-this.hips);}
 private high(i:number){let y=-Infinity;for(let r=0;r<RING;r++){const v=this.points[(i*RAYS.length+r)*3+1];if(v>y)y=v;}return y;}
 private deep(i:number){let y=Infinity;for(let r=0;r<RING;r++){const v=this.points[(i*RAYS.length+r)*3+1];if(v<y)y=v;}return y;}
 /** Highest or lowest point of a bone after its part of the bend. */
 private edge(i:number,way:1|-1){
  const m=this.rig.frames[i].elements,c=Math.cos(this.angle[i]),s=Math.sin(this.angle[i]),a=c*m[1]-s*m[2],b=c*m[5]-s*m[6],d=c*m[9]-s*m[10],y=c*m[13]-s*m[14]+this.dy[i],p=this.points;let best=-Infinity;
  for(let k=(i*TURNS+this.ring[i])*RING*3,end=k+RING*3;k<end;k+=3){const v=way*(a*p[k]+b*p[k+1]+d*p[k+2]);if(v>best)best=v;}return best===-Infinity?NaN:y+way*best;
 }
 /** Lowest point of a hanging part; the next link needs a little room to lie down in. */
 private under(i:number){
  const y=this.edge(i,-1),n=this.next[i];if(n<0)return y;const m=this.rig.frames[n].elements;return Math.min(y,Math.cos(this.angle[i])*m[13]-Math.sin(this.angle[i])*m[14]+this.dy[i]-.05);
 }
 /** Turns bone `i` by `more` about its own joint, wherever its carrier has taken that. */
 private hinge(i:number,by:number,more:number){
  const a=by<0?0:this.angle[by],m=this.rig.frames[i].elements,y=m[13],z=m[14],c=Math.cos(a),s=Math.sin(a),ny=c*y-s*z+(by<0?0:this.dy[by]),nz=s*y+c*z+(by<0?0:this.dz[by]),b=a+more,c2=Math.cos(b),s2=Math.sin(b);
  this.angle[i]=b;this.dy[i]=ny-(c2*y-s2*z);this.dz[i]=nz-(s2*y+c2*z);
 }
 /** Leans the trunk by `whole`, its first joint moved by `down` and `back`; returns how high the body then is and keeps how low. */
 private bow(whole:number,down:number,back:number){
  let top=-Infinity,low=Infinity;for(const i of this.order){if(this.part[i]===LEG)continue;const by=this.on[i];this.hinge(i,by,whole*this.adds[i]);if(by<0){this.dy[i]-=down;this.dz[i]-=back;}
   if(this.part[i]===RIDES&&!this.rig.loose(i)){const y=this.edge(i,1),d=this.edge(i,-1);if(y>top)top=y;if(d<low)low=d;}}this.low=low;return top;
 }
 /** Bends the solved pose by `share`, 0…1, and says whether anything had to bend. `size` is the scale of the figure. */
 apply(f:Frame,share:number,size:number):boolean{
  const r=this.rig,frames=r.frames,most=BENT/size;if(this.first<0||this.tall<most)return false;
  for(const l of this.legs)this.note(l);for(const l of this.arms)this.note(l);
  for(let i=0;i<this.ring.length;i++){const m=frames[i].elements;this.ring[i]=Math.round(Math.atan2(-m[8],m[0])/Math.PI*TURNS+TURNS)%TURNS;}
  // Who lies or squats already has nothing to bend.
  const top=this.bow(0,0,0),k=share*smooth(0,.12,top-most);if(k<=0)return false;
  // The hips sink as far as knees can fold, and go back as far as the feet let them.
  const hip=frames[this.legs.length?this.legs[0].upper:this.first].elements[13],legs=this.legs.length>0,sunk=legs?Math.min(hip,clamp(this.hips*.5,.40,Math.min(.60,most-this.thigh-.07))):hip;const upright=smooth(.45,.85,hip/this.hips);let back=legs?.30*upright:0;
  for(const l of this.legs){const span=(r.span(l.name)*.97)**2-(sunk-l.target.y)**2;back=Math.min(back,Math.max(0,Math.sqrt(Math.max(0,span))-Math.max(0,l.target.z)));}
  // As upright as the ceiling allows. Of somebody who has folded up, what he leans already is part of the whole.
  const c=frames[this.chest].elements,own=Math.max(0,Math.atan2(c[6],c[5]));let a=LEAST*upright,b=Math.max(a,MOST-own*(1-upright));let high=this.bow(a,hip-sunk,back)-most;
  if(high>0){
   // Halved four times it is near enough for a straight line: halving alone leaves steps of a centimetre in which a head would tremble.
   let under=this.bow(b,hip-sunk,back)-most;for(let i=0;i<7&&under<0;i++){const m=i<4?(a+b)/2:a+(b-a)*high/(high-under),y=this.bow(m,hip-sunk,back)-most;if(Math.abs(y)<1e-4){b=m;break;}if(y>0){a=m;high=y;if(i>3)under*=.5;}else{b=m;under=y;if(i>3)high*=.5;}}
  }else b=a;
  let over=this.bow(b,hip-sunk,back)-most;
  // Somebody on his knees has no room to go lower: rather a hat against the lintel than a head under the boards.
  const down=hip-sunk+(over>0?over:-Math.min(-over,Math.max(0,.03-this.low)));this.bow(b*k,down*k,back*k);r.least=.05*k;r.most=most-.05+2*(1-k);
  // Whatever hangs from the trunk without a will of its own lies down on the floor instead of going through it.
  for(const i of this.order){if(!this.hangs[i]||this.part[i])continue;const by=this.on[i];this.hinge(i,by,0);const low=this.under(i);if(!(low<.012))continue;
   // The smallest turn that does it, looked for in steps, so that it grows without a leap while the back goes down.
   const way=r.rested(i).z>.03?-1:1;let lo=0,hi=.15,deep=low-.012,free=0;while(hi<1.7&&(this.hinge(i,by,way*hi),(free=this.under(i)-.012)<0)){lo=hi;deep=free;hi+=.15;}
   for(let n=0;n<4&&free>1e-4;n++){const m=n?lo+(hi-lo)*deep/(deep-free):(lo+hi)/2;this.hinge(i,by,way*m);const u=this.under(i)-.012;if(u<0){lo=m;deep=u;free*=.5;}else{hi=m;free=u;deep*=.5;}}this.hinge(i,by,way*hi);}
  this.share=k;this.write();r.solve();
  for(const l of this.legs)this.fold(l,k);for(const l of this.arms)this.stoop(f,l,k);
  return true;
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
  l.target.setFromMatrixPosition(r.frames[l.end]).lerp(spot.set(at.x+l.side*.06,Math.max(l.hang+.03+.05*lift,at.y-span*.96),at.z+.12+.15*step),k);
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
