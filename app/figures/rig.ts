import * as THREE from 'three';
import type {Sculpt,Vec} from './sculpt.ts';

const UP=new THREE.Vector3(0,1,0),ONE=new THREE.Vector3(1,1,1);
const v1=new THREE.Vector3(),v2=new THREE.Vector3(),v3=new THREE.Vector3(),v4=new THREE.Vector3(),q1=new THREE.Quaternion(),q2=new THREE.Quaternion(),m1=new THREE.Matrix4(),m2=new THREE.Matrix4();
const world=new THREE.Matrix4(),spin=new THREE.Quaternion(),turn=new THREE.Quaternion(),anchor=new THREE.Vector3(),dir=new THREE.Vector3(),pose=new THREE.Vector3(),place=new THREE.Vector3();
const shoulder=new THREE.Vector3(),elbow=new THREE.Vector3(),hinge=new THREE.Vector3(),wrist=new THREE.Vector3(),whole=new THREE.Quaternion(),lowerTurn=new THREE.Quaternion();
/** A limb of two bones and an end, solved so that the end reaches a point. */
type Limb={upper:number;lower:number;end:number;a:number;b:number;dirA:THREE.Vector3;dirB:THREE.Vector3;hinge:THREE.Vector3};
export type SpringTuning={/** Pull back to the pose, per second. */stiff:number;/** Share of the speed kept each 1/60 s. */keep:number;gravity:number;/** Widest swing from the pose, radians. */limit:number;/** Lowest height the tip may reach. */floor?:number;/** Keeps the tip this far from the figure's axis. */clear?:number;/** Cloth over legs: hangs at least this far in front of (or behind) knees, shins and feet. */legs?:number};
type Chain={bones:number[];offsets:THREE.Vector3[];lengths:number[];/** Resting direction of each link. */ways:THREE.Vector3[];points:THREE.Vector3[];before:THREE.Vector3[];tune:SpringTuning;/** 1 hangs in front of the legs, -1 behind, 0 beside. */side:number;/** Bearing of its resting tip from the axis. */east:number;south:number;/** Farthest from the axis that its tip lies down: within a corridor, or where it was modelled if that is farther out. */wide:number;/** Which legs it covers. */covers:Limb[]};
const basis=(d:THREE.Vector3,h:THREE.Vector3,out:THREE.Matrix4)=>out.makeBasis(d,h,v4.crossVectors(d,h).normalize());

/** The skeleton of one figure plus its solvers. A frame runs: `rest()`, turn bones, `solve()`, `reach(...)`, `settle(...)`. */
/** The steepest way past a leg found so far, and the link that has to go that way: its upper end (z towards its own side, y), its side and
 * its length. A list of numbers, because a closure over them would leave a box for every one, at every link in every picture. */
const TANGENT=new Float64Array(5),/** Metres from the axis at which cloth that lies on the floor ends, a hand's breadth inside the walls. */CORRIDOR=.55;
/** Lets the link pass a point of the leg at distance `r`. */
const tangent=(y:number,z:number,r:number)=>{const f=z*TANGENT[3]-TANGENT[1],d=TANGENT[2]-y,far=Math.sqrt(f*f+d*d);if(far>TANGENT[4]+r||far<.02)return;const need=Math.min(1.5,Math.atan2(f,d)+Math.asin(Math.min(.5,r/far)));if(need>TANGENT[0])TANGENT[0]=need;};
export class Rig{
 readonly bones:THREE.Bone[]=[];readonly skeleton:THREE.Skeleton;readonly names:readonly string[];
/** Number of each bone's parent, -1 for one that stands by itself. */ readonly parentage:readonly number[];private get parents(){return this.parentage;}private index=new Map<string,number>();private origin:THREE.Vector3[]=[];private joints:THREE.Vector3[];
 /** Bone matrices relative to the figure, kept beside three's own so solvers can read them mid-frame. */
 readonly frames:THREE.Matrix4[]=[];
 /** Everything that hangs from a bone, found when it is first moved by itself. */private under:number[][]=[];private limbs=new Map<string,Limb>();private chains:Chain[]=[];private world={x:0,y:0,z:0,sin:0,cos:1};private sprung=new Set<number>();private cold=true;private place=new THREE.Vector3();private heading=0;
 constructor(s:Sculpt){
  this.names=s.names;this.parentage=s.parents;this.joints=s.joints;
  s.names.forEach((name,i)=>{const b=new THREE.Bone(),p=s.parents[i];b.name=name;b.position.copy(s.joints[i]);if(p>=0){b.position.sub(s.joints[p]);this.bones[p].add(b);}this.bones.push(b);this.origin.push(b.position.clone());this.index.set(name,i);this.frames.push(new THREE.Matrix4());});
  this.skeleton=new THREE.Skeleton(this.bones,s.joints.map(j=>new THREE.Matrix4().makeTranslation(-j.x,-j.y,-j.z)));
 }
 get roots(){return this.bones.filter((_,i)=>this.parents[i]<0);}
 has(name:string){return this.index.has(name);}
 bone(name:string){const i=this.index.get(name);if(i===undefined)throw new Error('No bone '+name);return this.bones[i];}
 /** Whether a bone hangs in a chain that settles by itself. */
 loose(i:number){return this.sprung.has(i);}
 /** Resting place of a bone's joint, by number. */
 rested(i:number):THREE.Vector3{return this.joints[i];}
 /** The limbs that `reach` can bend, by the numbers of their bones. */
 joined(){return [...this.limbs].map(([name,{upper,lower,end}])=>({name,upper,lower,end}));}
 /** Resting place of a joint in the figure. */
 joint(name:string){return this.joints[this.index.get(name)!];}
 /** Puts every bone that is not simulated back to its modelled position and size. Only bones without children may be scaled: the solvers do not see it. */
 rest(){for(let i=0;i<this.bones.length;i++){this.bones[i].position.copy(this.origin[i]);this.bones[i].scale.set(1,1,1);if(!this.sprung.has(i))this.bones[i].rotation.set(0,0,0);}}
 private frame(i:number){const b=this.bones[i];b.matrix.compose(b.position,b.quaternion,ONE);const p=this.parents[i];if(p<0)this.frames[i].copy(b.matrix);else this.frames[i].multiplyMatrices(this.frames[p],b.matrix);}
 /** Works out where every bone is after posing. */
 solve(){for(let i=0;i<this.bones.length;i++)this.frame(i);}
 private below(i:number){
  let all=this.under[i];
  if(!all){all=this.under[i]=[];for(let k=i+1;k<this.bones.length;k++){let p=this.parents[k];while(p>i)p=this.parents[p];if(p===i)all.push(k);}}
  for(let k=0;k<all.length;k++)this.frame(all[k]);
 }
 /** Where a point given in rest coordinates has moved to with its bone. */
 at(name:string,out=new THREE.Vector3(),from?:Vec){const i=this.index.get(name)!;if(from)out.set(...from).sub(this.joints[i]);else out.set(0,0,0);return out.applyMatrix4(this.frames[i]);}
 /** Declares a two-bone limb. `pole` is the direction its middle joint bends towards at rest: knees forward, elbows back. */
 limb(name:string,upper:string,lower:string,end:string,pole:Vec){
  const u=this.index.get(upper)!,l=this.index.get(lower)!,e=this.index.get(end)!,dirA=this.joints[l].clone().sub(this.joints[u]),dirB=this.joints[e].clone().sub(this.joints[l]),a=dirA.length(),b=dirB.length();
  dirA.normalize();dirB.normalize();this.limbs.set(name,{upper:u,lower:l,end:e,a,b,dirA,dirB,hinge:new THREE.Vector3(...pole).cross(dirA).normalize()});
 }
 /** Longest distance the limb can span. */
 span(name:string){const l=this.limbs.get(name)!;return l.a+l.b;}
 /** Bends a limb so its end joint lies on `target` (figure space), middle joint towards `pole`. The end bone keeps the
  * orientation `hold`, or follows the lower bone. Call after `solve`. */
 reach(name:string,target:THREE.Vector3,pole:THREE.Vector3,hold?:THREE.Quaternion){
  const l=this.limbs.get(name)!,s=shoulder.setFromMatrixPosition(this.frames[l.upper]),n=v2.copy(target).sub(s),far=Math.max(Math.abs(l.a-l.b)+1e-4,Math.min(l.a+l.b-1e-4,n.length()));n.normalize();
  const cos=(l.a*l.a+far*far-l.b*l.b)/(2*l.a*far),sin=Math.sqrt(Math.max(0,1-cos*cos)),p=v3.copy(pole).addScaledVector(n,-pole.dot(n));if(p.lengthSq()<1e-8)p.set(0,0,1).addScaledVector(n,-n.z);p.normalize();
  this.above(p,n,s.y+n.y*l.a*cos,l.a*sin,Math.min(.05,target.y),s.x>0);
  elbow.copy(s).addScaledVector(n,l.a*cos).addScaledVector(p,l.a*sin);wrist.copy(s).addScaledVector(n,far).sub(elbow).normalize();hinge.crossVectors(p,n).normalize();elbow.sub(s).normalize();
  this.align(l.dirA,l.hinge,elbow,whole);this.align(l.dirB,l.hinge,wrist,lowerTurn);
  const parent=this.parents[l.upper];if(parent>=0)q1.setFromRotationMatrix(this.frames[parent]).invert();else q1.identity();
  this.bones[l.upper].quaternion.copy(q1).multiply(whole);this.bones[l.lower].quaternion.copy(q2.copy(whole).invert()).multiply(lowerTurn);if(hold)this.bones[l.end].quaternion.copy(q2.copy(lowerTurn).invert()).multiply(hold);
  this.frame(l.upper);this.below(l.upper);
 }
 /** Turns the way `p` in which a middle joint bends round the line `n` of its limb until the joint is no lower than `floor`: whoever
  * squats with a foot behind him would else put his knee through the boards. It gives way to its own side. `y` is the
  * height of the line there, `out` how far the joint stands off it. */
 private above(p:THREE.Vector3,n:THREE.Vector3,y:number,out:number,floor:number,left:boolean){
  const most=Math.sqrt(Math.max(0,1-n.y*n.y)),need=out>1e-4?Math.min(most,(floor-y)/out):0;if(p.y>=need||most<1e-3||need<=-most)return;
  const up=v1.set(0,1,0).addScaledVector(n,-n.y).normalize(),c=need/most,side=v4.set(left?1:-1,0,0);side.x*=c-p.y/most;side.add(p).addScaledVector(up,-side.dot(up));if(side.lengthSq()<1e-8)side.crossVectors(n,up);p.copy(up).multiplyScalar(c).addScaledVector(side.normalize(),Math.sqrt(1-c*c));
 }
 /** Rotation that takes a bone's resting direction to `now` with its bending axis on the limb's current hinge. */
 private align(rest:THREE.Vector3,restHinge:THREE.Vector3,now:THREE.Vector3,out:THREE.Quaternion){
  v1.copy(restHinge).addScaledVector(rest,-restHinge.dot(rest)).normalize();basis(rest,v1,m1).transpose();v1.copy(hinge).addScaledVector(now,-hinge.dot(now)).normalize();return out.setFromRotationMatrix(basis(now,v1,m2).multiply(m1));
 }
 /** Declares a chain that hangs, lags and settles. `tip` is the free end after the last bone, in rest coordinates. */
 spring(bones:readonly string[],tip:Vec,tune:SpringTuning){
  const ids=bones.map(b=>this.index.get(b)!),offsets=ids.map((id,i)=>(i+1<ids.length?this.joints[ids[i+1]].clone():new THREE.Vector3(...tip)).sub(this.joints[id]));ids.forEach(i=>this.sprung.add(i));
  const bearing=Math.hypot(tip[0],tip[2])||1,front=tip[2]/bearing,aside=tip[0]/bearing,covers:Limb[]=[];
  if(tune.legs!==undefined)for(const [name,x] of [['legL',1],['legR',-1]] as const){const l=this.limbs.get(name);if(!l)throw new Error('Declare the legs before the cloth that covers them');if(aside*x>-.25)covers.push(l);}
  this.chains.push({bones:ids,offsets,lengths:offsets.map(o=>o.length()),ways:offsets.map(o=>o.clone().normalize()),points:ids.map(()=>new THREE.Vector3()),before:ids.map(()=>new THREE.Vector3()),tune,side:Math.abs(front)<.2?0:Math.sign(front),east:aside,south:front,wide:Math.max(CORRIDOR,Math.hypot(tip[0],tip[2])),covers});
 }
 /** Height above the soles that no free end sinks below in this picture, whatever its tuning says. Chains that hang clear of the
  * floor when their body stands have no floor of their own; a bent back brings them down to it. */
 least=-Infinity;/** The same for what is too low to pass under upright. */most=Infinity;
 /** How much faster than its own time cloth and hair come to rest: a being that listens has stopped, hem and all. */haste=1;
 /** Forgets all motion, for a figure that was moved or not drawn for a while. */
 still(){this.cold=true;}
 /** Swings a link outwards until thigh, knee, shin and toes lie behind it. The angle is the tangent from the link's upper
  * end to a circle around each point of the leg, so cloth drapes over a raised knee instead of being thrown up. */
 private clearLegs(c:Chain,anchor:THREE.Vector3,x:THREE.Vector3,old:THREE.Vector3,length:number){
  const w=this.world,s=c.side,gap=c.tune.legs!,za=((anchor.x-w.x)*w.sin+(anchor.z-w.z)*w.cos)*s,ya=anchor.y-w.y,yt=x.y-w.y,zt=((x.x-w.x)*w.sin+(x.z-w.z)*w.cos)*s,now=Math.atan2(zt-za,ya-yt);
  TANGENT[0]=now;TANGENT[1]=za;TANGENT[2]=ya;TANGENT[3]=s;TANGENT[4]=length;
  for(let i=0;i<c.covers.length;i++){
   const l=c.covers[i],h=this.frames[l.upper].elements,k=this.frames[l.lower].elements,a=this.frames[l.end].elements,hy=h[13],hz=h[14],ky=k[13],kz=k[14],ay=a[13],az=a[14];
   tangent(hy+(ky-hy)*.45,hz+(kz-hz)*.45,gap*1.1);tangent(hy+(ky-hy)*.7,hz+(kz-hz)*.7,gap*1.1);tangent(ky,kz,gap);
   tangent(ky+(ay-ky)*.33,kz+(az-kz)*.33,gap*.8);tangent(ky+(ay-ky)*.67,kz+(az-kz)*.67,gap*.8);tangent(ay,az,gap*.8);
   // Heel and toe lie behind and in front of the ankle along the foot's own axis.
   const toe=s>0?.13:-.06;tangent(ay+a[9]*toe-.04,az+a[10]*toe,gap*.5);
  }
  // Being pushed is not being thrown: only a little of the push turns into speed.
  const need=TANGENT[0];if(need>now){const reach=Math.sqrt((zt-za)*(zt-za)+(ya-yt)*(ya-yt)),d=(za+Math.sin(need)*reach-zt)*s,up=anchor.y-Math.cos(need)*reach-x.y;x.x+=w.sin*d;x.z+=w.cos*d;x.y+=up;old.x+=w.sin*d*.85;old.z+=w.cos*d*.85;old.y+=up*.85;}
 }
 /** A tip that meets the floor, or a low ceiling, keeps its distance: what is left of the link lies down along it, away from the body rather than
  * under it, and more so the deeper it would have gone. */
 private lay(c:Chain,anchor:THREE.Vector3,x:THREE.Vector3,floor:number,length:number){
  const w=this.world,deep=Math.min(1,Math.abs(floor-x.y)/length),drop=anchor.y-floor,flat=Math.sqrt(Math.max(0,length*length-drop*drop)),ex=c.east*w.cos+c.south*w.sin,ez=c.south*w.cos-c.east*w.sin;
  let dx=x.x-anchor.x+ex*deep*length,dz=x.z-anchor.z+ez*deep*length;const far=Math.sqrt(dx*dx+dz*dz);if(far<1e-4){dx=ex;dz=ez;}else{dx/=far;dz/=far;}
  // A link that only brushes the floor stays as it hangs: a long one would be thrown far aside by the last two centimetres.
  const part=Math.min(1,deep*4),out=far+(flat-far)*part*part*(3-2*part);
  // Where it would come through a wall it turns aside and lies along that wall: pulled in, it would be too long for its place and go under the floor.
  // Of a back bent double the links hang from beyond that line already, and would leap from one side to the other.
  const ax=anchor.x-w.x,az=anchor.z-w.z,al=Math.sqrt(ax*ax+az*az),most=this.least<0&&al>.02&&out>.02?(c.wide*c.wide-al*al-out*out)/(2*al*out):1;
  if(most>-1&&most<1&&(dx*ax+dz*az)/al>most){const ux=ax/al,uz=az/al,across=(dx*uz-dz*ux<0?-1:1)*Math.sqrt(1-most*most);dx=ux*most+uz*across;dz=uz*most-ux*across;}
  x.set(anchor.x+dx*out,floor,anchor.z+dz*out);
 }
 /** Advances every chain in world space, so walking, turning and stopping swing cloth and hair by themselves.
  * `wind` is an extra acceleration. Call last. */
 settle(position:THREE.Vector3,facing:number,dt:number,wind?:THREE.Vector3){
  if(!this.chains.length)return;const turned=Math.atan2(Math.sin(facing-this.heading),Math.cos(facing-this.heading)),start=this.heading,from=place.copy(this.place),fresh=this.cold||from.distanceToSquared(position)>1.5||Math.abs(turned)>1.2;
  const quick=this.haste,steps=fresh?24:dt>0?Math.min(4*quick,Math.max(1,Math.ceil(dt*quick*60-.2))):0,h=fresh?1/60:steps?Math.min(dt,.08)*quick/steps:0;
  // While time stands still, so does every thread.
  if(!steps)return;
  // The pull is a spring: twice as many steps take a quarter of it each, or cloth would hang stiffer the faster a machine is.
  for(let n=0;n<this.chains.length;n++){const c=this.chains[n],t=c.tune,keep=t.keep**(h*60),pull=1-Math.exp(-t.stiff*h*h*60);
   for(let k=0;k<steps;k++){
    const f=fresh?1:(k+1)/steps,angle=start+turned*f;world.makeRotationY(angle).setPosition(v1.copy(from).lerp(position,f));spin.setFromAxisAngle(UP,angle);
    const wx=world.elements[12],wy=world.elements[13],wz=world.elements[14],w=this.world;w.x=wx;w.y=wy;w.z=wz;w.sin=Math.sin(angle);w.cos=Math.cos(angle);
    for(let i=0;i<c.bones.length;i++){
     const id=c.bones[i],p=this.parents[id],len=c.lengths[i],x=c.points[i],old=c.before[i];
     anchor.copy(this.origin[id]);if(p>=0){anchor.applyMatrix4(this.frames[p]);turn.setFromRotationMatrix(this.frames[p]);}else turn.identity();
     anchor.applyMatrix4(world);turn.premultiply(spin);pose.copy(c.offsets[i]).applyQuaternion(turn);
     if(fresh&&k===0){x.copy(anchor).add(pose);old.copy(x);}
     {v1.copy(x).sub(old).multiplyScalar(keep);old.copy(x);x.add(v1);x.y-=t.gravity*h*h;if(wind)x.addScaledVector(wind,h*h);x.lerp(v1.copy(anchor).add(pose),pull);}
     dir.copy(x).sub(anchor);if(dir.lengthSq()<1e-10)dir.copy(pose);dir.normalize();v2.copy(pose).divideScalar(len||1);const swing=dir.angleTo(v2);if(swing>t.limit)dir.lerp(v2,1-t.limit/swing).normalize();
     x.copy(anchor).addScaledVector(dir,len);
     if(t.clear){const rx=x.x-wx,rz=x.z-wz,r=Math.sqrt(rx*rx+rz*rz);if(r<t.clear){v2.set(anchor.x-wx,0,anchor.z-wz);if(r>.01)v2.set(rx,0,rz);v2.normalize();x.x=wx+v2.x*t.clear;x.z=wz+v2.z*t.clear;}}
     if(c.side&&c.covers.length)this.clearLegs(c,anchor,x,old,len);
     const floor=t.floor===undefined?this.least:Math.max(t.floor,this.least);if(x.y<wy+floor)this.lay(c,anchor,x,wy+floor,len);else if(x.y>wy+this.most)this.lay(c,anchor,x,wy+this.most,len);
     v1.copy(x).sub(anchor).normalize().applyQuaternion(turn.invert());this.bones[id].quaternion.setFromUnitVectors(c.ways[i],v1);this.frame(id);
    }
   }
   this.below(c.bones[0]);
  }
  this.cold=false;this.place.copy(position);this.heading=facing;
 }
}
