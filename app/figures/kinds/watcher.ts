import * as THREE from 'three';
import type {Design,Frame} from '../figure.ts';
import type {Rig} from '../rig.ts';
import {gait} from '../gait.ts';
import {mix,smooth} from '../sculpt.ts';
import {EYE,NECK_TOP,KNOT,cabinet,cordTip,leafAt,leaves,stilt} from './_watcher-wood.ts';
import {REACH,SKIRT,arm,neck,robe} from './_watcher-body.ts';

/** 遠見の厨子: a lookout on stilts whose head is shut in a cabinet for an image that never came.
 * If you can see its face, it can see you: slot, depth and door leaves are its sight, built as joinery. */
const HIP={x:.10,y:1.39},KNEE=.96,TIP=.03,LEG=HIP.y-TIP,SHOULDER=REACH.long[0],RAD=Math.PI/180;
/** A stance in numbers. Directions are those of a body whose long arm is the left one; the other variant mirrors them. */
const STAND={
 low:.030,back:0,lean:.02,bend:.03,curl:.05,
 // The cabinet either keeps its own level in the room (`level` 1) or hangs on the neck by `nx,ny,nz`.
 level:1,cy:2.218,cz:.02,nx:0,ny:.19,nz:.02,nod:0,tip:0,aim:0,
 leaf:135,gape:0,
 // Long arm: upper arm, forearm, fingers, palm; `steady` takes it off the shoulder's rise and fall.
 ux:.05,uy:-1,uz:-.06,fx:-.03,fy:-1,fz:.12,hx:-.03,hy:-1,hz:.06,px:-1,py:0,pz:.15,steady:0,sy:0,sz:0,fist:.14,hook:.30,thumb:.05,point:.08,
 // Wrist of the short arm, on the cloth of the belly.
 wx:-.095,wy:1.205,wz:.138};
type Stance=typeof STAND;type Key='asleep'|'walk'|'sweep'|'suspect'|'felt'|'up'|'point'|'trace'|'look'|'giveup'|'stunned';
const SLEEP:Stance={...STAND,low:1.26,lean:.61,bend:0,curl:0,level:0,nx:.012,ny:.128,nz:-.075,leaf:0,ux:.56,uy:-.80,uz:.12,fx:-.97,fy:-.08,fz:.20,hx:-1,hy:-.12,hz:-.05,px:0,py:0,pz:-1,fist:.35,hook:.5};
const STANCES:Record<Key,Stance>={
 asleep:SLEEP,walk:STAND,sweep:{...STAND,leaf:90},suspect:{...STAND,leaf:90,gape:45,aim:1},
 felt:{...STAND,leaf:90,gape:0,hx:.5,hy:-.35,hz:.8,px:-.2,py:-1,pz:-.3,fist:-.05,hook:.05,thumb:-.3,point:-.05},
 up:{...STAND,low:.012,back:-.055,lean:-.02,aim:1,ux:.42,uy:.06,uz:.905,fx:-.03,fy:1,fz:-.01,hx:.02,hy:1,hz:.05,px:-.12,py:0,pz:1,steady:1,sz:-.055,fist:.02,hook:.06,thumb:-.25,point:-.02},
 point:{...STAND,low:.11,lean:.20,bend:.06,curl:.04,cy:2.105,cz:.155,aim:1,ux:.15,uy:-.72,uz:-.66,fx:-.09,fy:.20,fz:.97,hx:-.06,hy:.16,hz:.98,px:-.35,py:-1,pz:.1,steady:1,sy:-.13,sz:.13,fist:1.30,hook:1.55,thumb:.55,point:.02},
 trace:{...STAND,low:.10,lean:.17,bend:.05,cy:2.125,cz:.13,leaf:90,ux:.10,uy:-.95,uz:-.24,fx:-.02,fy:-.98,fz:.10},
 look:{...STAND,leaf:90},
 giveup:{...STAND,low:.05,bend:.08,curl:.10,level:0,ny:.175,nz:.075,nod:.62,leaf:0},
 stunned:{...STAND,low:.30,back:-.17,lean:.17,bend:.09,curl:.10,level:0,nx:.028,ny:.125,nz:.055,nod:.80,tip:.17,leaf:0,ux:.10,uy:-1,uz:.03,fx:.02,fy:-1,fz:.05,hx:0,hy:-1,hz:.02,fist:.22,hook:.4,wx:-.17,wy:1.185,wz:.03}};
/** Seconds until a stance is reached: body, long arm, leaves. Wood and bone arrive exactly and then do not move at all. */
const TIME:Record<Key,readonly [number,number,number]>={asleep:[.3,.3,.3],walk:[.45,.60,.30],sweep:[.45,.60,.30],suspect:[.20,.22,.16],felt:[.22,.30,.2],up:[.18,.34,.12],point:[.15,.20,.10],trace:[.22,.34,.20],look:[.24,.30,.2],giveup:[.55,.50,.40],stunned:[.17,.17,.08]};
const NAMES=Object.keys(STAND) as (keyof Stance)[],ARM=NAMES.indexOf('ux'),SHORT=NAMES.indexOf('wx'),part=(i:number)=>i>=SHORT||i<NAMES.indexOf('leaf')?0:i>=ARM?1:2;
type Step={x:number;y:number;z:number;bear:number};
/** What the body remembers of itself: the stance it is leaving, and a foot it has not put down. */
type Memory={key:Key;from:Stance;now:Stance;start:number;seen:number;swept:number;held:number;/** 1 while the feet stay where the halt found them. */froze:number;feet:Step[];spots:{x:number;z:number;y:number;down:boolean}[]};
const memories=new WeakMap<Rig,Memory>();
const clamp=(x:number,a=0,b=1)=>x<a?a:x>b?b:x,ease=(t:number)=>smooth(0,1,t);
const hermite=(a:number,b:number,ma:number,mb:number,t:number)=>{const q=t*t,c=q*t;return (2*c-3*q+1)*a+(c-2*q+t)*ma+(-2*c+3*q)*b+(c-q)*mb;};
const keyOf=(f:Frame,m:Memory):Key=>{
 if(f.read==='stunned'||f.read==='trace'||f.read==='look'||f.read==='giveup')return f.read;
 if(f.read==='startle'||f.stand?.why==='signal')return 'up';if(f.read==='chase')return 'point';if(f.read==='suspect')return f.felt?'felt':'suspect';
 return f.t-m.swept<.9?'sweep':'walk';
};

/** The heron: the foot is drawn up behind, hangs under the body for a while, and is put down from above. */
function tread(f:Frame,m:Memory){
 const w=f.stride,v=w.speed,beat=w.walk.cadence(v),duty=w.walk.duty(v),plant=v*duty/(2*beat),air=v*(1-duty)/beat;
 w.feet.forEach((foot,i)=>{
  const s=clamp(((w.phase+w.homes[i].phase)%1-duty)/(1-duty)),out=m.feet[i];out.x=foot.x;out.y=foot.y;out.z=foot.z;out.bear=foot.bear;
  if(foot.load||w.moving<.05)return;
  // Where the plain swing would be, and where this one is; both begin and end on the same footfalls.
  const plain=-plant-air*s+(2*plant+air)*s*s*(3-2*s),own=s<.40?hermite(-plant,-.11,-.30,.12,s/.40):s<.60?mix(-.11,-.05,(s-.40)/.20):hermite(-.05,plant,.12,-.22,(s-.60)/.40);
  out.z+=(own-plain)*w.ahead;out.x+=(own-plain)*w.aside;out.y=mix(foot.y,.34*smooth(0,.36,s)*(1-smooth(.64,1,s)),w.moving);
 });
}
/** At the halt nothing is put right: the loaded stilt stands where it stood, and a foot in the air stays in the air. */
function halt(f:Frame,m:Memory,entered:boolean){
 const e=f.e,yaw=e.facing+(e.gaze??0)-f.lead,c=Math.cos(yaw),n=Math.sin(yaw),halted=f.read==='suspect';
 if(entered&&halted){
  const high=m.feet[0].y>m.feet[1].y?0:1;m.froze=1;m.held=f.t;
  m.feet.forEach((p,i)=>{m.spots[i]={x:e.position.x+p.x*c+p.z*n,z:e.position.z-p.x*n+p.z*c,y:p.y,down:i!==high||p.y<.16};});
 }
 if(!halted||Math.hypot(e.position.x-m.spots[0].x,e.position.z-m.spots[0].z)>.62)m.froze=Math.max(0,m.froze-f.dt/.24);
 if(m.froze<=0)return;
 const k=ease(m.froze);m.feet.forEach((p,i)=>{const q=m.spots[i],dx=q.x-e.position.x,dz=q.z-e.position.z,y=q.down?q.y*(1-ease((f.t-m.held)/.14)):q.y,lift=.05*Math.sin(Math.PI*k);p.x=mix(p.x,dx*c-dz*n,k);p.z=mix(p.z,dx*n+dz*c,k);p.y=mix(p.y,y,k)+lift;p.bear=mix(p.bear,q.down?1:0,k);});
}
/** How far the cabinet has come within one step, 0…1: it waits where it is in the world, then glides on to the next place. */
const WAIT=.16,RAMP=.16,FAST=1/(1-WAIT-RAMP),glide=(p:number)=>{const q=p-WAIT;if(q<=0)return 0;const end=1-WAIT-RAMP;return q<RAMP?FAST*q*q/(2*RAMP):q<end?FAST*(q-RAMP/2):1-FAST*(1-p)*(1-p)/(2*RAMP);};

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
  SKIRT.springs(r,{stiff:12,keep:.88});const d=Math.sign(r.joint('armLong').x);
  r.spring(['cordA'],cordTip(d,true),{stiff:7,keep:.90,gravity:9,limit:1.5});r.spring(['cordB'],cordTip(d,false),{stiff:8,keep:.90,gravity:9,limit:1.5});r.spring(['strawL'],[.164,.485,-.006],{stiff:10,keep:.88,gravity:7,limit:.9});
 },
 feet:[{x:-.12,z:0,phase:0},{x:.12,z:0,phase:.5}],walk:gait(.82,.135,.42,.34,{roll:0}),
 pose(f){
  const {rig:r,stride:w}=f,b=(n:string)=>r.bone(n),d=Math.sign(r.joint('armLong').x);let m=memories.get(r);
  if(!m)memories.set(r,m={key:'walk',from:{...STAND},now:{...STAND},start:-9,seen:-9,swept:-9,held:0,froze:0,feet:[0,1].map(()=>({x:0,y:0,z:0,bear:1})),spots:[0,1].map(()=>({x:0,z:0,y:0,down:true}))});
  // ---- Which stance, and how far on the way to it.
  if(Math.abs(f.e.gaze??0)>.02&&f.read!=='look')m.swept=f.t;
  const fresh=f.t<m.seen||f.t-m.seen>.4,key=f.read==='sleep'?'asleep':keyOf(f,m),entered=key!==m.key;m.seen=f.t;
  if(entered){m.key=key;Object.assign(m.from,m.now);m.start=f.t-f.dt;}if(fresh){m.start=-99;m.froze=0;}
  const goal=STANCES[key],now=m.now,time=TIME[key],ago=f.t-m.start;NAMES.forEach((n,i)=>{const t=ago/time[part(i)];now[n]=t>=1?goal[n]:mix(m.from[n],goal[n],ease(t));});
  // Waking runs from the feet up; f.sleep is a smoothstep over 1.5 s, turned back into seconds here.
  const rising=f.sleep>0?1.5*(.5-Math.sin(Math.asin(clamp(2*f.sleep-1,-1,1))/3)):9,wake=(a:number,c:number)=>1-ease((rising-a)/(c-a));
  const pose=f.sleep>0?{...now}:now,down=wake(.15,.95),lying=wake(.05,.62);
  if(f.sleep>0)NAMES.forEach((n,i)=>{pose[n]=mix(now[n],SLEEP[n],i<NAMES.indexOf('level')?down:part(i)===2?wake(1.10,1.5):part(i)===1?wake(.35,1.05):wake(.50,1.12));});

  // ---- Feet, then the pelvis, which can never be higher than the loaded stilt lets it.
  tread(f,m);halt(f,m,entered);
  if(lying>0)m.feet.forEach((p,i)=>{const side=i?1:-1;p.x=mix(p.x,side*.045,lying);p.z=mix(p.z,-.555,lying);p.y=mix(p.y,0,lying)+.05*Math.sin(Math.PI*lying);p.bear=mix(p.bear,0,lying);});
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
  spot.lerp(a3.set(0,1.775,.345),near);
  const drop=q?clamp(Math.atan2(spot.y+EYE-NECK_TOP-q.y,Math.max(.4,Math.hypot(q.x,q.z)-spot.z)),0,.35):0;
  own.setFromEuler(euler.set(pose.nod+drop*pose.aim+.26*nod*searching,f.lead*pose.level*(1-near*.5),pose.tip*d,'YXZ'));
  const chest=turn.setFromRotationMatrix(frame(r,'chest')).invert();a3.copy(spot).sub(base);const long=a3.length();
  const bent=hold.setFromUnitVectors(UP,a3.normalize()).multiply(own.clone().slerp(new THREE.Quaternion(),.55));b('neck').quaternion.copy(chest).multiply(bent);
  bent.invert();b('cabinet').position.copy(a3).multiplyScalar(long).applyQuaternion(bent);b('cabinet').quaternion.copy(bent).multiply(own);
  const gape=mix(pose.leaf+pose.gape*f.open,20,near)*RAD;for(const [name,k] of [['leafOver',d],['leafUnder',-d]] as const)b(name).rotation.y=k*(gape-Math.PI/2);

  // ---- Fingers, limbs.
  for(const [n,k] of [['handLong',d],['handShort',-d]] as const){const wide=n==='handLong';b(n+'-fingers').rotation.z=k*(wide?pose.fist:.10);b(n+'-tips').rotation.z=k*(wide?pose.hook:.22);b(n+'-thumb').rotation.z=k*(wide?pose.thumb:-.1);if(wide)b(n+'-point').rotation.z=k*pose.point;}
  r.solve();
  m.feet.forEach((p,i)=>{const side=i?1:-1;r.reach('leg'+(i?'L':'R'),a1.set(p.x,p.y+TIP,p.z),a2.set(side*mix(.10,.85,lying),1.1*lying,1));});
  const swing=.10*w.wave(1,.30)*still*(1-pose.steady),shoulder=r.at('armLong',a1);if(pose.steady)shoulder.lerp(a2.set(d*.150,SHOULDER+pose.sy,pose.sz),pose.steady);
  const upper=a2.set(pose.ux*d,pose.uy,pose.uz-swing).normalize(),fore=a3.set(pose.fx*d,pose.fy,pose.fz-swing*1.5),fingers=a4.set(pose.hx*d,pose.hy,pose.hz-swing*1.7);
  const elbow=a5.copy(shoulder).addScaledVector(upper,.5);
  if(key==='point'&&q){const t=ease(ago/time[1]),dx=q.x-elbow.x,dz=q.z-elbow.z,dy=q.y-elbow.y,far=Math.max(.8,Math.hypot(dx,dz)),yaw=clamp(Math.atan2(dx,Math.max(.3,dz)),-.35,.35),rise=clamp(Math.atan2(dy,far),-.45,.35);fore.lerp(a1.set(Math.sin(yaw)*Math.cos(rise),Math.sin(rise),Math.cos(yaw)*Math.cos(rise)),t);fingers.lerp(a1,t);}
  if(key==='felt'&&q){const t=ease(ago/time[1]),far=Math.hypot(q.x,q.z)||1,ox=q.x/far,oz=q.z/far;a1.set(ox*.34,1.05,oz*.34).sub(r.at('armLong')).normalize();upper.lerp(a1,t).normalize();fore.lerp(a1,t);fingers.lerp(a1.set(ox,-.25,oz),t);elbow.copy(r.at('armLong')).addScaledVector(upper,.5);}
  const wrist=elbow.clone().addScaledVector(fore.normalize(),.5),middle=r.at('armLong').add(wrist).multiplyScalar(.5);
  // Fingers and palm give the hand its bearing; the thumb follows from the side it is on.
  fingers.normalize();const palm=new THREE.Vector3(pose.px*d,pose.py,pose.pz);palm.addScaledVector(fingers,-palm.dot(fingers)).normalize();
  const grip=(F:THREE.Vector3,N:THREE.Vector3,k:number)=>hold.setFromRotationMatrix(basis.makeBasis(N.clone().multiplyScalar(-k),F.clone().negate(),new THREE.Vector3().crossVectors(N,F).multiplyScalar(k)));
  r.reach('armLong',wrist,elbow.sub(middle).addScaledVector(a1.set(0,0,-1),.02),grip(fingers,palm,d));
  const onBelly=r.at('spine',new THREE.Vector3(),[pose.wx*d,pose.wy,pose.wz]),limp=smooth(-.11,-.16,pose.wx);
  r.reach('armShort',onBelly,a1.set(-d*.55,-.1,-1),grip(new THREE.Vector3(mix(.86,.05,limp)*d,mix(-.50,-1,limp),mix(.06,.1,limp)).normalize(),new THREE.Vector3(mix(.05,1,limp)*d,0,mix(-1,.0,limp)).addScaledVector(UP,0).normalize(),-d));
 },
};
