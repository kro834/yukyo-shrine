import * as THREE from 'three';
import type {Design,Frame} from '../figure.ts';
import type {Rig} from '../rig.ts';
import {gait} from '../gait.ts';
import {mix,smooth,type Vec} from '../sculpt.ts';
import {EYE,NECK_TOP,KNOT,cabinet,cordTip,leafAt,leaves,stilt} from './_watcher-wood.ts';
import {REACH,SKIRT,arm,neck,robe} from './_watcher-body.ts';

/** 遠見の厨子: a lookout on stilts whose head is shut in a cabinet for an image that never came.
 * If you can see its face, it can see you: slot, depth and door leaves are its sight, built as joinery. */
const HIP={x:.10,y:1.39},KNEE=.96,TIP=.03,LEG=HIP.y-TIP,ROOM=.545,SHOULDER=REACH.long[0],RAD=Math.PI/180;
/** The long arm as two directions, upper arm and forearm; kept as the wrist seen from the shoulder and the way the elbow points.
 * Between two wrists that are near the body every other place is near it too, which cannot be said of two directions: this arm
 * would sweep a circle of more than a metre through a corridor. */
const folded=(u:Vec,f:Vec)=>{const U=new THREE.Vector3(...u).normalize(),F=new THREE.Vector3(...f).normalize(),e=U.clone().sub(F).normalize(),w=U.add(F).multiplyScalar(.5);return {lx:w.x,ly:w.y,lz:w.z,ex:e.x*.5,ey:e.y,ez:e.z};};
/** A stance in numbers. Directions are those of a body whose long arm is the left one; the other variant mirrors them. */
const STAND={
 low:.012,back:0,lean:.02,bend:.03,curl:.05,
 // The cabinet either keeps its own level in the room (`level` 1) or hangs on the neck by `nx,ny,nz`.
 level:1,cy:2.218,cz:.02,nx:0,ny:.19,nz:.02,nod:0,tip:0,aim:0,
 leaf:135,gape:0,
 // Long arm: fingers, palm; `steady` takes it off the shoulder's rise and fall.
 ...folded([.10,-1,-.07],[.0,-1,.10]),hx:-.03,hy:-1,hz:.06,px:-1,py:0,pz:.15,steady:0,sy:0,sz:0,fist:.14,hook:.30,thumb:.05,point:.08,
 // Wrist of the short arm, on the cloth of the belly.
 bx:-.095,by:1.205,bz:.160};
type Stance=typeof STAND;type Key='asleep'|'walk'|'sweep'|'suspect'|'felt'|'up'|'point'|'trace'|'look'|'giveup'|'stunned';
const SLEEP:Stance={...STAND,low:.98,back:-.10,lean:-.30,bend:1.40,curl:.15,level:0,nx:.012,ny:.065,nz:-.205,leaf:0,...folded([.27,-.94,.10],[-.80,-.13,.22]),hx:-.85,hy:-.24,hz:-.16,px:0,py:-1,pz:.12,fist:-.12,hook:.25,bx:-.10,by:1.64,bz:.44};
const STANCES:Record<Key,Stance>={
 asleep:SLEEP,walk:STAND,sweep:{...STAND,leaf:90},suspect:{...STAND,leaf:90,gape:45,aim:1},
 felt:{...STAND,leaf:90,gape:0,hx:.5,hy:-.35,hz:.8,px:-.2,py:-1,pz:-.3,fist:-.05,hook:.05,thumb:-.3,point:-.05},
 up:{...STAND,back:-.055,lean:-.02,aim:1,...folded([.33,.07,.94],[-.03,1,-.01]),hx:.02,hy:1,hz:.05,px:-.12,py:0,pz:1,steady:1,sz:-.055,fist:.02,hook:.06,thumb:-.25,point:-.02},
 point:{...STAND,low:.11,lean:.20,bend:.06,curl:.04,cy:2.105,cz:.155,aim:1,bx:-.075,by:1.36,bz:.172,...folded([.15,-.72,-.66],[-.09,.20,.97]),hx:-.06,hy:.16,hz:.98,px:-.35,py:-1,pz:.1,steady:1,sy:-.13,sz:.13,fist:.62,hook:.85,thumb:.25,point:-.03},
 trace:{...STAND,low:.10,lean:.17,bend:.05,cy:2.125,cz:.13,leaf:90,...folded([.10,-.95,-.24],[-.02,-.98,.10])},
 look:{...STAND,leaf:90},
 giveup:{...STAND,low:.05,bend:.08,curl:.10,level:0,ny:.175,nz:.075,nod:.62,leaf:0},
 stunned:{...STAND,low:.30,back:-.17,lean:.17,bend:.09,curl:.10,level:0,nx:.028,ny:.125,nz:.055,nod:.80,tip:.17,leaf:0,...folded([.10,-1,.03],[.02,-1,.05]),hx:0,hy:-1,hz:.02,fist:.22,hook:.4,bx:-.17,by:1.185,bz:.03}};
/** Seconds until a stance is reached: body, long arm, leaves. Wood and bone arrive exactly and then do not move at all. */
const TIME:Record<Key,readonly [number,number,number]>={asleep:[.3,.3,.3],walk:[.45,.60,.30],sweep:[.45,.60,.30],suspect:[.20,.22,.16],felt:[.22,.30,.2],up:[.14,.34,.12],point:[.15,.23,.10],trace:[.22,.34,.20],look:[.24,.30,.2],giveup:[.55,.50,.40],stunned:[.17,.17,.08]};
/** Elbow of the pointing arm, seen from its shoulder: behind the ribs, so that the finger comes no farther than the knees do. */
const POINTING=new THREE.Vector3(.15,-.72,-.66).setLength(.5).toArray() as Vec,MIRROR=new THREE.Vector3();
const NAMES=Object.keys(STAND) as (keyof Stance)[],ARM=NAMES.indexOf('lx'),SHORT=NAMES.indexOf('bx'),part=(i:number)=>i>=SHORT||i<NAMES.indexOf('leaf')?0:i>=ARM?1:2;
/** Fingers and palm. Two directions that point opposite ways meet in nothing halfway, so on the way over they swing out to the front. */
const TURNS=(['hx','px'] as const).map(n=>NAMES.indexOf(n));
function pass(from:Stance,to:Stance,t:(i:number)=>number,out:Stance){
 NAMES.forEach((n,i)=>{const k=t(i);out[n]=k>=1?to[n]:mix(from[n],to[n],ease(k));});
 for(const i of TURNS){const [x,y,z]=NAMES.slice(i,i+3),k=ease(t(i));if(k>0&&k<1)out[z]+=2.4*k*(1-k)*Math.max(0,-(from[x]*to[x]+from[y]*to[y]+from[z]*to[z])/Math.max(.1,Math.hypot(from[x],from[y],from[z])*Math.hypot(to[x],to[y],to[z])));}
}
type Step={x:number;y:number;z:number;bear:number};
/** What the body remembers of itself: the stance it is leaving, and a foot it has not put down. */
type Memory={key:Key;from:Stance;now:Stance;start:number;seen:number;swept:number;held:number;/** 1 while the feet stay where the halt found them. */froze:number;feet:Step[];/** Where each foot left the ground, along the way, how much of its swing is gone, and how long it takes. */swing:{from:number;gone:number;time:number}[];spots:{x:number;z:number;y:number;down:boolean}[]};
const memories=new WeakMap<Rig,Memory>();
const clamp=(x:number,a=0,b=1)=>x<a?a:x>b?b:x,ease=(t:number)=>smooth(0,1,t);
const hermite=(a:number,b:number,ma:number,mb:number,t:number)=>{const q=t*t,c=q*t;return (2*c-3*q+1)*a+(c-2*q+t)*ma+(-2*c+3*q)*b+(c-q)*mb;};
const keyOf=(f:Frame,m:Memory):Key=>{
 if(f.read==='stunned'||f.read==='trace'||f.read==='look'||f.read==='giveup')return f.read;
 if(f.read==='startle'||f.stand?.why==='signal')return 'up';if(f.read==='chase')return 'point';if(f.read==='suspect')return f.felt?'felt':'suspect';
 return f.t-m.swept<.9?'sweep':'walk';
};

/** The heron: the foot is drawn up behind, hangs under the body for a while, and is put down from above. It leaves and lands with
 * the footfalls of the stride, but in between the plain swing would trail far behind a body that runs. */
function tread(f:Frame,m:Memory){
 const w=f.stride,k=1/w.size,v=w.speed,beat=w.walk.cadence(v),duty=w.walk.duty(v),plant=k*v*duty/(2*beat);
 w.feet.forEach((foot,i)=>{
  const out=m.feet[i],leg=m.swing[i],along=foot.z*w.ahead+(foot.x-k*w.homes[i].x)*w.aside;out.x=foot.x;out.y=foot.y;out.z=foot.z;out.bear=foot.bear;
  if(foot.load){leg.from=along;leg.gone=0;return;}
  if(!leg.gone)leg.time=Math.max(.5*(1-duty),1-(w.phase+w.homes[i].phase)%1)/beat;
  const s=leg.gone=Math.min(1,leg.gone+w.dt/leg.time),own=s<.40?hermite(leg.from,-.11,-.30,.12,s/.40):s<.60?mix(-.11,-.05,(s-.40)/.20):hermite(-.05,plant,.12,-.22,(s-.60)/.40),off=(own-along)*w.moving*(1-smooth(.92,1,s));
  out.z+=off*w.ahead;out.x+=off*w.aside;out.y=mix(foot.y,.34*smooth(0,.36,s)*(1-smooth(.64,1,s)),w.moving);
 });
}
/** At the halt nothing is put right: the loaded stilt stands where it stood, and a foot in the air stays in the air. Struck, both drop. */
function halt(f:Frame,m:Memory,entered:boolean){
 const e=f.e,yaw=e.facing+(e.gaze??0)-f.lead,c=Math.cos(yaw),n=Math.sin(yaw),size=f.stride.size,struck=f.read==='stunned',halted=f.read==='suspect'||struck;
 if(entered&&halted){
  const high=m.feet[0].y>m.feet[1].y?0:1;m.froze=1;m.held=f.t-f.dt;
  m.feet.forEach((p,i)=>{const z=struck?clamp(p.z,-.30,.26):p.z;m.spots[i]={x:e.position.x+(p.x*c+z*n)*size,z:e.position.z+(z*c-p.x*n)*size,y:p.y,down:struck||i!==high||p.y<.16};});
 }
 if(!halted||Math.hypot(e.position.x-m.spots[0].x,e.position.z-m.spots[0].z)>.62)m.froze=Math.max(0,m.froze-f.dt/.24);
 if(m.froze<=0)return;
 const k=ease(m.froze);m.feet.forEach((p,i)=>{const q=m.spots[i],dx=(q.x-e.position.x)/size,dz=(q.z-e.position.z)/size,y=q.down?q.y*(1-ease((f.t-m.held)/.13)):q.y,lift=.05*Math.sin(Math.PI*k);p.x=mix(p.x,dx*c-dz*n,k);p.z=mix(p.z,dx*n+dz*c,k);p.y=mix(p.y,y,k)+lift;p.bear=mix(p.bear,q.down?1:0,k);});
}
/** How far the cabinet has come within one step, 0…1: it waits where it is in the world, then glides on to the next place. */
const WAIT=.20,RAMP=.13,FAST=1/(1-WAIT-RAMP),glide=(p:number)=>{const q=p-WAIT;if(q<=0)return 0;const end=1-WAIT-RAMP;return q<RAMP?FAST*q*q/(2*RAMP):q<end?FAST*(q-RAMP/2):1-FAST*(1-p)*(1-p)/(2*RAMP);};

/** Holds the fingers steeper where they would stand out farther than a corridor allows, and flat where the floor is. */
function within(wrist:THREE.Vector3,dir:THREE.Vector3,long:number,room:number){
 const x=dir.x*long,z=dir.z*long,flat=x*x+z*z,along=wrist.x*x+wrist.z*z,left=room*room-wrist.x*wrist.x-wrist.z*wrist.z;
 if(flat+2*along>left){const s=left<=0?0:clamp((Math.sqrt(along*along+flat*left)-along)/flat);dir.x*=s;dir.z*=s;dir.y=(dir.y<-.3?-1:1)*Math.sqrt(Math.max(0,1-dir.x*dir.x-dir.z*dir.z));}
 dir.y=Math.max(dir.y,(.045-wrist.y)/long);dir.normalize();
}
const a1=new THREE.Vector3(),a2=new THREE.Vector3(),a3=new THREE.Vector3(),a4=new THREE.Vector3(),a5=new THREE.Vector3(),turn=new THREE.Quaternion(),own=new THREE.Quaternion(),hold=new THREE.Quaternion(),euler=new THREE.Euler(),basis=new THREE.Matrix4(),UP=new THREE.Vector3(0,1,0);
const frame=(r:Rig,name:string)=>r.frames[r.names.indexOf(name)];

export const watcher:Design={
 variants:2,
 build(s,variant){
  const d=variant?-1:1,X=.150;
  s.bone('hips',null,[0,1.42,0]);s.bone('spine','hips',[0,1.53,0]);s.bone('chest','spine',[0,1.76,0]);s.bone('neck','chest',[0,2.045,0]);s.bone('cabinet','neck',[0,NECK_TOP,0]);
  s.bone('leafOver','cabinet',leafAt(d,true));s.bone('leafUnder','cabinet',leafAt(d,false));const [kx,ky,kz]=KNOT(d);s.bone('cordA','leafOver',[kx+d*.002,ky-.010,kz+.005]);s.bone('cordB','leafOver',[kx+d*.002,ky-.010,kz-.005]);
  for(const [which,k] of [['Long',d],['Short',-d]] as const){const [top,elbow,wrist]=which==='Long'?REACH.long:REACH.short;s.bone('arm'+which,'chest',[k*X,top,0]);s.bone('fore'+which,'arm'+which,[k*X,elbow,-.006]);s.bone('hand'+which,'fore'+which,[k*X,wrist,0]);}
  for(const [k,side] of [['L',1],['R',-1]] as const){s.bone('thigh'+k,'hips',[side*HIP.x,HIP.y,0]);s.bone('shin'+k,'thigh'+k,[side*HIP.x,KNEE,0]);s.bone('foot'+k,'shin'+k,[side*.12,TIP,0]);}
  s.bone('strawL','shinL',[.166,.594,-.009]);SKIRT.bones(s);
  cabinet(s,d,variant);leaves(s,d);neck(s);robe(s,d);arm(s,'Long',d);arm(s,'Short',-d);stilt(s,'L',1);stilt(s,'R',-1);
 },
 joints(r){
  for(const k of ['L','R'])r.limb('leg'+k,'thigh'+k,'shin'+k,'foot'+k,[0,0,1]);for(const k of ['Long','Short'])r.limb('arm'+k,'arm'+k,'fore'+k,'hand'+k,[0,0,-1]);
  SKIRT.springs(r);const d=Math.sign(r.joint('armLong').x);
  r.spring(['cordA'],cordTip(d,true),{stiff:11,keep:.80,gravity:9,limit:1.5});r.spring(['cordB'],cordTip(d,false),{stiff:12,keep:.80,gravity:9,limit:1.5});r.spring(['strawL'],[.164,.485,-.006],{stiff:22,keep:.60,gravity:7,limit:.9});
 },
 feet:[{x:-.12,z:0,phase:0},{x:.12,z:0,phase:.5}],walk:gait(.82,.135,.42,.34,{roll:0,plant:.405}),
 pose(f){
  const {rig:r,stride:w}=f,b=(n:string)=>r.bone(n),d=Math.sign(r.joint('armLong').x);let m=memories.get(r);
  if(!m)memories.set(r,m={key:'walk',from:{...STAND},now:{...STAND},start:-9,seen:-9,swept:-9,held:0,froze:0,feet:[0,1].map(()=>({x:0,y:0,z:0,bear:1})),swing:[0,1].map(()=>({from:0,gone:0,time:.3})),spots:[0,1].map(()=>({x:0,z:0,y:0,down:true}))});
  // ---- Which stance, and how far on the way to it.
  if(Math.abs(f.e.gaze??0)>.02&&f.read!=='look')m.swept=f.t;
  const fresh=f.t<m.seen||f.t-m.seen>.4,key=f.read==='sleep'?'asleep':keyOf(f,m),entered=key!==m.key;m.seen=f.t;
  if(entered){m.key=key;Object.assign(m.from,m.now);m.start=f.t-f.dt;}if(fresh){m.start=-99;m.froze=0;}
  const goal=STANCES[key],now=m.now,time=TIME[key],ago=f.t-m.start;pass(m.from,goal,i=>ago/time[part(i)],now);
  // Waking runs from the feet up; f.sleep is a smoothstep over 1.5 s, turned back into seconds here.
  const rising=f.sleep>0?1.5*(.5-Math.sin(Math.asin(clamp(2*f.sleep-1,-1,1))/3)):9,wake=(a:number,c:number)=>1-ease((rising-a)/(c-a));
  const pose=f.sleep>0?{...now}:now,trunk=NAMES.indexOf('level'),down=wake(.15,.95),lying=wake(.05,.62);
  if(f.sleep>0)pass({...now},SLEEP,i=>{const k=i<trunk?down:part(i)===2?wake(1.10,1.5):part(i)===1?wake(.25,.95):wake(.50,1.12);return .5-Math.sin(Math.asin(1-2*k)/3);},pose);

  // The stilts come down behind it, longer than the room there is, so the body goes forward over its knees meanwhile.
  const forward=.145*Math.sin(Math.PI*lying);pose.back+=forward;

  // ---- Feet, then the pelvis, which can never be higher than the loaded stilt lets it.
  tread(f,m);halt(f,m,entered);
  if(lying>0)m.feet.forEach((p,i)=>{const side=i?1:-1;p.x=mix(p.x,side*.150,lying)+side*.07*Math.sin(Math.PI*lying);p.z=mix(p.z,-.10,lying)-.36*Math.sin(Math.PI*lying);p.y=mix(p.y,.99,lying);p.bear=mix(p.bear,0,lying);});
  const hips=b('hips'),still=f.idle,load=m.feet[1].bear-m.feet[0].bear,span=LEG*.996;let y=1.42-pose.low;
  const shift=load*.028*(1-.4*w.run)*(1-down);for(const [i,p] of m.feet.entries()){const flat=Math.hypot(p.z-pose.back,p.x-shift-(i?1:-1)*HIP.x),most=.03+TIP+p.y+Math.sqrt(Math.max(.05,span*span-flat*flat));if(most<y)y+=(most-y)*p.bear;}
  hips.position.set(shift,y,pose.back);

  // ---- Trunk. It gives way to the cabinet: whatever the steps do to it is taken up below the neck.
  const step=w.speed/(2*w.walk.cadence(w.speed)),p=(w.phase*2)%1,lag=step*(glide(p)-p+WAIT*.62)*w.moving*still*(1-f.chase)*(key==='walk'||key==='sweep'?1:0),run=w.run*f.chase;
  hips.rotation.set(pose.lean+.10*lag,.05*w.wave(1,.25)*still,-.35*shift);b('spine').rotation.set(pose.bend+.14*lag,-.06*w.wave(1,.25)*still,.2*shift);b('chest').rotation.set(pose.curl+.16*lag,-.05*w.wave(1,.25)*still,.25*shift+d*.018);
  r.solve();

  // ---- Cabinet, set in the room and not on the shoulders; the neck has to follow.
  const near=f.near*(key==='point'?1:0),q=f.quarry,base=r.at('neck',a1),searching=f.search*w.moving*still*(1-f.chase),nod=w.phase<.5?Math.sin(w.phase*2*Math.PI)**2:0;
  const spot=a2.set(base.x+pose.nx*d,base.y+pose.ny,base.z+pose.nz).lerp(a3.set(lag*w.aside,pose.cy+.030*searching,pose.cz+lag*w.ahead),pose.level);
  spot.lerp(a3.set(0,1.775,.288),near);
  const drop=q?clamp(Math.atan2(spot.y+EYE-NECK_TOP-q.y,Math.max(.4,Math.hypot(q.x,q.z)-spot.z)),0,.35):0;
  own.setFromEuler(euler.set(pose.nod+drop*pose.aim+.26*nod*searching,f.lead*pose.level*(1-near*.5),pose.tip*d,'YXZ'));
  const chest=turn.setFromRotationMatrix(frame(r,'chest')).invert();a3.copy(spot).sub(base);const long=a3.length();
  const neck=hold.setFromUnitVectors(UP,a3.normalize()).multiply(own.clone().slerp(new THREE.Quaternion(),.55));b('neck').quaternion.copy(chest).multiply(neck);
  neck.invert();b('cabinet').position.copy(a3).multiplyScalar(long).applyQuaternion(neck);b('cabinet').quaternion.copy(neck).multiply(own);
  const gape=mix(pose.leaf+pose.gape*f.open,20,near)*RAD;for(const [name,k] of [['leafOver',d],['leafUnder',-d]] as const)b(name).rotation.y=k*(gape-Math.PI/2);

  // ---- Fingers, limbs.
  for(const [n,k] of [['handLong',d],['handShort',-d]] as const){const wide=n==='handLong';b(n+'-fingers').rotation.z=-k*(wide?pose.fist:.03);b(n+'-tips').rotation.z=-k*(wide?pose.hook:.06);b(n+'-thumb').rotation.z=-k*(wide?pose.thumb:-.1);if(wide)b(n+'-point').rotation.z=-k*pose.point;}
  r.solve();
  m.feet.forEach((p,i)=>{const side=i?1:-1;r.reach('leg'+(i?'L':'R'),a1.set(p.x,p.y+TIP,p.z),a2.set(side*mix(.10,.45,lying),0,1));});SKIRT.drape(r);
  const swing=.10*w.wave(1,.30)*still*(1-pose.steady),shoulder=r.at('armLong',a1);if(pose.steady)shoulder.lerp(a2.set(d*.150,SHOULDER+pose.sy,pose.sz),pose.steady);
  const wrist=a2.set(pose.lx*d,pose.ly,pose.lz-1.2*swing),bent=a3.set(pose.ex*d,pose.ey,pose.ez),fingers=a4.set(pose.hx*d,pose.hy,pose.hz-1.7*swing),t=ease(ago/time[1]);
  if(key==='point'&&q){
   const from=a5.set(...POINTING).multiply(MIRROR.set(d,1,1)).add(shoulder),dx=q.x-from.x,dz=q.z-from.z,yaw=clamp(Math.atan2(dx,Math.max(.3,dz)),-.35,.35),rise=clamp(Math.atan2(q.y-from.y,Math.max(.8,Math.hypot(dx,dz))),-.45,.35),to=new THREE.Vector3(Math.sin(yaw)*Math.cos(rise),Math.sin(rise),Math.cos(yaw)*Math.cos(rise));
   wrist.lerp(from.sub(shoulder).addScaledVector(to,.5),t);fingers.lerp(to,t);
  }
  if(key==='felt'&&q){const far=Math.hypot(q.x,q.z)||1,ox=q.x/far,oz=q.z/far;wrist.lerp(a5.set(ox*.34,1.05,oz*.34).sub(shoulder).setLength(.985),t);fingers.lerp(a5.set(ox,-.25,oz),t);}
  wrist.add(shoulder);wrist.y=Math.max(wrist.y,.115);wrist.z-=forward*1.2;within(wrist,fingers.normalize(),.23,ROOM+.06*lying);
  // Fingers and palm give the hand its bearing; the thumb follows from the side it is on.
  const palm=new THREE.Vector3(pose.px*d,pose.py,pose.pz);palm.addScaledVector(fingers,-palm.dot(fingers)).normalize();
  const grip=(F:THREE.Vector3,N:THREE.Vector3,k:number)=>hold.setFromRotationMatrix(basis.makeBasis(N.clone().multiplyScalar(-k),F.clone().negate(),new THREE.Vector3().crossVectors(N,F).multiplyScalar(k)));
  r.reach('armLong',wrist,bent,grip(fingers,palm,d));
  // The other hand lies on the cloth, and the cloth goes where the thigh under it goes.
  const limp=smooth(-.12,-.165,pose.bx),under=d>0?'R':'L',up=r.at('shin'+under,a5).sub(r.at('thigh'+under,a1)).applyQuaternion(turn.setFromRotationMatrix(frame(r,'spine')).invert()),ride=Math.max(0,Math.atan2(up.z,-up.y))*(1-limp)*(1-down),c=Math.cos(ride),n=Math.sin(ride),low=pose.by-1.41,out=pose.bz-.03;
  const onBelly=r.at('spine',new THREE.Vector3(),[pose.bx*d,1.41+low*c+out*n,.03-low*n+out*c]),lifted=(x:number,y:number,z:number)=>new THREE.Vector3(x,y*c+z*n,z*c-y*n).normalize();
  r.reach('armShort',onBelly,a1.set(-d*.55,-.1,-1),grip(lifted(mix(.86,.05,limp)*d,mix(-.50,-1,limp),mix(.06,.1,limp)),lifted(mix(.05,1,limp)*d,0,mix(-1,.0,limp)),-d));
 },
};
