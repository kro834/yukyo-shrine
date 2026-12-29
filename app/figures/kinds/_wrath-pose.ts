import * as THREE from 'three';
import type {Frame} from '../figure.ts';
import type {Rig} from '../rig.ts';
import {mix,smooth,type Vec} from '../sculpt.ts';
import {carry} from '../biped.ts';
import {PLATES} from './_wrath-body.ts';

/** Its body is a clock, so every attitude is a list of numbers and every moment is a measured way from one to the next. */
type Pose={/** Height and setback of the pelvis. */hip:number;back:number;/** Trunk: forward from the hips, from the waist, turned, tipped. */lean:number;bend:number;twist:number;tip:number;
 /** Head: 1 looks where it believes you are, 0 holds the three angles that follow. */look:number;nod:number;turn:number;cant:number;
 /** Wrist, the way the elbow points, and which way the palm faces (a quaternion). */hx:number;hy:number;hz:number;ex:number;ey:number;ez:number;q0:number;q1:number;q2:number;q3:number;curl:number;
 /** 1 stands in a stance of its own, 0 on its footsteps. */stance:number;rx:number;ry:number;rz:number;rp:number;lx:number;ly:number;lz:number;lp:number;
 /** Joints: opened from the middle outward, opened all alike (metres), out of true, heat inside. */open:number;gap:number;skew:number;heat:number;/** 0 roars, 1 is shut. */shut:number};
const euler=new THREE.Euler(),quat=new THREE.Quaternion();
/** Turned by x, after a turn by y and z. At rest the hand hangs with its palm to the front. */
const palm=(x:number,y:number,z:number)=>{quat.setFromEuler(euler.set(x,y,z,'XYZ'));return {q0:quat.x,q1:quat.y,q2:quat.z,q3:quat.w};};
const FEET={stance:0,rx:-.23,ry:.09,rz:0,rp:0,lx:.23,ly:.09,lz:0,lp:0},SHUT={open:0,gap:0,skew:0,heat:0};
/** Its weight hangs on the right leg, the good one; the shoulders have turned after the hand that is left. */
const STAND:Pose={hip:.985,back:-.02,lean:.05,bend:.08,twist:.10,tip:.035,look:0,nod:.12,turn:-.06,cant:-.06,hx:-.45,hy:1.0,hz:.12,ex:-1,ey:0,ez:-.5,...palm(-.1,1.35,-.08),curl:.55,...FEET,...SHUT,shut:.12};
const POSES={
 stand:STAND,
 /** Somebody leaned it against nothing and went away. */
 sleep:{...STAND,hip:.93,back:-.10,lean:.10,bend:.20,nod:.50,cant:.05,skew:.8,shut:.7,hx:-.43,hy:.94,hz:.16},
 loom:{...STAND,hip:.86,back:-.06,lean:.10,bend:.06,look:1,hx:-.43,hy:1.72,hz:.22,ex:-1,ey:-.9,ez:-.2,...palm(.12,0,Math.PI-.06),curl:-.1,shut:.2},
 /** Before it stands anywhere: a bar, half a face over it, a palm beside the face. */
 gather:{...STAND,hip:1.0,look:1,hx:-.39,hy:1.985,hz:.17,ex:-.35,ey:-.5,ez:.8,...palm(.06,0,Math.PI-.10),curl:-.1,shut:.3},
 windup:{...STAND,hip:.415,back:-.23,lean:.25,bend:.10,look:1,nod:0,hx:-.385,hy:2.02,hz:.10,ex:-.5,ey:-.2,ez:-.8,...palm(.10,0,Math.PI+.03),curl:-.22,stance:1,rx:-.245,rz:.02,lx:.24,lz:.05,open:1,heat:1,shut:1},
 /* The elbow already points back while the arm is up: bent in the rush it stays behind the shoulder and does not swing out into the wall. */
 rush:{...STAND,hip:.72,back:-.255,lean:.33,bend:.20,twist:0,look:1,hx:-.22,hy:1.93,hz:.36,ex:-.5,ey:-.2,ez:-.8,...palm(.34,0,Math.PI-.10),curl:-.05,shut:0},
 /** It has thrown itself past you and stands beside itself for a second. */
 recover:{...STAND,hip:1.0,back:-.02,lean:-.03,bend:.02,tip:.05,nod:.35,turn:.78,cant:-.10,hx:-.46,hy:1.0,hz:.03,skew:1,shut:.55,curl:.75},
 trace:{...STAND,hip:.72,back:-.255,lean:.33,bend:.18,twist:0,nod:-.30,hx:-.40,hy:1.02,hz:.20,ex:-1,ey:-.4,ez:-.4,...palm(-.5,1.1,0),shut:.2},
 giveup:{...STAND,hip:.90,back:-.08,lean:.14,bend:.16,tip:.06,nod:.58,hx:-.40,hy:.86,hz:.20,shut:.8},
 stun:{...STAND,hip:.52,back:-.235,lean:.24,bend:.22,tip:-.16,nod:.58,turn:.12,cant:.10,hx:-.37,hy:.36,hz:.22,ex:-.7,ey:0,ez:-.8,...palm(-.15,1.5,-.05),curl:.8,stance:1,rx:-.215,ry:.200,rz:-.40,rp:1.10,lx:.235,lz:.09,gap:.012,skew:.5,shut:.35},
} satisfies Record<string,Pose>;
type Name=keyof typeof POSES;
const KEYS=Object.keys(STAND) as (keyof Pose)[],group=(...k:(keyof Pose)[])=>k;
const HEAD=group('look','nod','turn','cant'),ARM=group('hx','hy','hz','ex','ey','ez','q0','q1','q2','q3','curl'),WOOD=group('open','heat'),MOUTH=group('shut'),BODY=KEYS.filter(k=>![...HEAD,...ARM,...WOOD,...MOUTH].includes(k));
/** When each part sets off and when it arrives. What is heavy starts at once and is stopped by the floor, not by a muscle. */
type Course=Record<'body'|'head'|'arm'|'wood'|'mouth',readonly [number,number]>;
const CALM:Course={body:[0,.30],head:[0,.30],arm:[0,.32],wood:[0,.2],mouth:[0,.3]};
const COURSE:Record<Name,Course>={stand:CALM,sleep:CALM,loom:CALM,gather:CALM,trace:CALM,giveup:CALM,
 windup:{body:[0,.19],head:[.04,.30],arm:[0,.44],wood:[.20,.50],mouth:[.16,.46]},rush:{body:[0,.12],head:[0,.10],arm:[0,.10],wood:[0,.05],mouth:[0,.09]},
 recover:{body:[0,.25],head:[.04,.34],arm:[.06,.42],wood:[0,.2],mouth:[.05,.4]},stun:{body:[0,.16],head:[0,.17],arm:[0,.18],wood:[0,.05],mouth:[0,.16]}};
/** A palm turns the shorter way round, or half way it would spin on the spot. */
const PALM=group('q0','q1','q2','q3'),short=(from:Pose,to:Pose)=>PALM.reduce((n,k)=>n+from[k]*to[k],0)<0?-1:1;
const fallen=(t:number)=>t<=0?0:t>=1?1:t*t*(2.2-1.2*t),dropped=(t:number)=>mix(THREE.MathUtils.clamp(t,0,1),smooth(0,1,t),.15),eased=(t:number)=>smooth(0,1,t);
type Memory={now:Pose;from:Pose;scene:string;yaw:number;pitch:number;hit:number;/** Where the elbow pointed last. */elbow:THREE.Vector3;/** The two beams of the arm, upper and lower: where they pointed last, and where they did when it was struck. */beams:readonly THREE.Vector3[];struck:readonly THREE.Vector3[];/** How far the wrist is on its way round the shoulder. */past:number;/** Height of your eyes when it last saw them. */brow:number;feet:readonly Step[]};
/** How far a foot is drawn from its footfall, and how much steeper; and where it was drawn last. */
type Step={off:THREE.Vector4;last:THREE.Vector3};
const memories=new WeakMap<Rig,Memory>();
/** Small fixed faults of every block, so that it never comes to rest the same way as it was carved. */
const fault=(k:number,c:number)=>Math.sin(k*12.9898+c*78.233)*43758.5453%1;
/** Blocks that part along their own normals, the order in which they do, and their height for the arrival. */
const BLOCKS:readonly (readonly [bone:string,normal:Vec,late:number])[]=[['bellyL',[.9,0,.25],0],['bellyR',[-.9,0,.25],0],['chestL',[.92,.3,.1],.18],['chestR',[-.92,.3,.1],.18],['pelvisL',[.9,-.35,.1],.18],['pelvisR',[-.9,-.35,.1],.18],
 ['scarf1',[-.25,.75,.2],.34],['scarf2',[.25,.75,.2],.34],['scarf0',[-.9,.45,0],.46],['scarf3',[.9,.45,0],.46],['thighL-front',[.2,0,1],.40],['thighR-front',[-.2,0,1],.40],['foreR-back',[0,0,-1],.46],['shinL-front',[.1,0,1],.52],['shinR-front',[-.1,0,1],.52],['faceL',[.85,0,.35],.52],['faceR',[-.85,0,.35],.52],['stump',[.3,-.9,0],.46]];
const target=new THREE.Vector3(),pole=new THREE.Vector3(),hold=new THREE.Quaternion(),a=new THREE.Vector3(),b=new THREE.Vector3(),away=new THREE.Vector3(),turn=new THREE.Quaternion(),want=new THREE.Quaternion(),stray=new THREE.Vector4();

function scene(f:Frame):Name{
 if(f.arrive>0)return 'gather';if(f.beat)return f.beat;
 return f.read==='stunned'?'stun':f.read==='startle'?'windup':f.read==='trace'?'trace':f.read==='giveup'?'giveup':f.sleep>.55?'sleep':f.open>.02&&f.read==='suspect'?'loom':'stand';
}
export function pose(f:Frame){
 const r=f.rig,w=f.stride,name=scene(f),goal=POSES[name],key=name+(f.beat??'');let m=memories.get(r);
 if(!m)memories.set(r,m={now:{...goal},from:{...goal},scene:key,yaw:0,pitch:0,hit:9,elbow:new THREE.Vector3(),beams:[new THREE.Vector3(),new THREE.Vector3()],struck:[new THREE.Vector3(),new THREE.Vector3()],past:0,brow:1.6,feet:[0,1].map(()=>({off:new THREE.Vector4(0,0,0,0),last:new THREE.Vector3()}))});
 if(m.scene!==key){m.scene=key;Object.assign(m.from,m.now);m.hit=0;m.struck.forEach((d,i)=>d.copy(m.beams[i]));}else m.hit+=f.dt;
 // The clock of the attack counts by itself; everything else counts from the change. Startled it has only a third of a second.
 const t=f.beat?f.into:m.hit*(name==='windup'?1.5:1),c=COURSE[name],p=m.now,go=(keys:readonly (keyof Pose)[],[from,to]:readonly [number,number],how:(t:number)=>number)=>{const q=how((t-from)/(to-from)),way=short(m.from,goal);for(const k of keys)p[k]=mix(m.from[k],goal[k]*(PALM.includes(k)?way:1),q);};
 if(name==='loom'){const way=short(STAND,goal);for(const k of KEYS)p[k]=mix(STAND[k],goal[k]*(PALM.includes(k)?way:1),eased(f.open));Object.assign(m.from,p);}else{go(BODY,c.body,name==='windup'||name==='stun'?fallen:eased);go(HEAD,c.head,eased);go(ARM,c.arm,name==='stun'?dropped:eased);go(WOOD,c.wood,eased);go(MOUTH,c.mouth,eased);}
 // Where you are. In the last moments of the windup not even that moves it.
 if(f.quarry&&!(name==='windup'&&t>.34)){r.at('head',a);const dx=f.quarry.x-a.x,dy=f.quarry.y-a.y-.13,dz=Math.max(.3,f.quarry.z-a.z);m.yaw=THREE.MathUtils.clamp(Math.atan2(dx,dz),-.8,.8);m.pitch=THREE.MathUtils.clamp(-Math.atan2(dy,Math.hypot(dx,dz)),-.35,.5);}
 // Struck down it has no speed left, though the footsteps still remember the last one; or its feet would stay in the air as they were.
 const haste=name==='stun'?0:smooth(7,10,w.speed),own=p.stance*(1-haste),steps=1-p.stance,limp=(w.feet[1].bear-.5)*w.moving*steps*(1-w.run*.7),near=f.near*(f.beat==='windup'?0:1),rushing=name==='rush'||name==='trace'?eased(t/.12):name==='recover'?1-eased(t/.2):0;
 // In the last metre it draws itself up behind its hand.
 const hip=mix(p.hip,.88,near),back=mix(p.back,-.18,near),lean=mix(p.lean,.16,near),bend=mix(p.bend,.10,near);
 // Trunk. The left leg is the short one: it drops onto that side and heaves itself off again.
 carry(f,{low:1.02-hip+.05*Math.max(0,limp)*(1-rushing),bob:.016*steps*(1-rushing)+.022*rushing,sway:-.02*steps*(1-rushing),twist:.10*steps});
 // The footfall that still bears lies a whole step behind when the ground is suddenly fast; the foot is drawn under the body, so
 // that footfall must not hold the pelvis down either: it would stay crouched for a tenth of a second and then leap.
 const h=r.bone('hips');h.position.y=mix(h.position.y,r.joint('hips').y-(1.02-hip)+.022*w.wave(2,.12),rushing);const jolt=name==='windup'?Math.exp(-Math.max(0,t-.19)*16)*Math.sin(Math.max(0,t-.19)*55)*(t<.5?1:0):0;h.position.z=back;h.position.y-=.010*jolt;h.rotation.x+=lean;
 r.bone('spine').rotation.set(bend*.5,p.twist*.4,p.tip*.4-.05*limp);r.bone('chest').rotation.set(bend*.5,p.twist*.6+(.22*rushing+.07*(1-rushing)*steps)*w.wave(1,.30),p.tip*.6+.04*limp);
 // Joints: from the middle outward, or all alike; and out of true for as long as it has not collected itself.
 const wide=(late:number)=>.011*smooth(late,late+.48,p.open)+p.gap*.5;r.bone('chest').position.y+=2*wide(.1);r.bone('spine').position.y+=1.4*wide(0);r.bone('neck').position.y+=wide(.4);
 BLOCKS.forEach(([bone,n,late],k)=>{const o=r.bone(bone),d=wide(late)*(bone.endsWith('front')||bone.endsWith('back')?2:1)+.004*Math.abs(jolt)*(1-late),s=p.skew*(1+.35*limp);o.position.x+=n[0]*d+.007*s*fault(k,1);o.position.y+=n[1]*d+.006*s*fault(k,2);o.position.z+=n[2]*d+.007*s*fault(k,3);o.rotation.set(.030*s*fault(k,4),.030*s*fault(k,5),.035*s*fault(k,6));});
 // The scarf is loose timber: it hangs in the air for a moment while the shoulders fall away beneath it.
 if(name==='windup'){const lift=.045*smooth(0,.09,t)*(1-smooth(.15,.24,t));for(let i=0;i<4;i++)r.bone('scarf'+i).position.y+=lift*(1+.35*fault(i,9));}
 r.bone('jaw').rotation.x=-.44*p.shut+.10*(1-p.shut)*rushing;r.bone('jaw').position.y-=.5*wide(.5)*(1-p.shut);
 r.bone('neck').position.y-=.030*Math.max(rushing,p.stance*p.look);r.bone('neck').rotation.set((p.nod*.35)*(1-p.look)-.35*(lean+bend)*p.look,p.turn*.35,p.cant*.4);
 r.solve();
 // Head: held against the lean of the trunk while it looks at you.
 turn.setFromRotationMatrix(r.frames[r.names.indexOf('neck')]).invert();want.setFromEuler(euler.set(m.pitch,m.yaw+f.lead*.2,p.cant,'YXZ'));want.premultiply(turn);
 hold.setFromEuler(euler.set(p.nod*.65,p.turn*.65+(f.read==='look'?f.lead:0),p.cant*.6,'YXZ'));r.bone('head').quaternion.copy(hold).slerp(want,p.look);
 // Arm. In the last metre the palm comes down over your eyes, wherever they are.
 hold.set(p.q0,p.q1,p.q2,p.q3).normalize();{const o=name==='stun'?goal:p;target.set(o.hx,o.hy,o.hz);pole.set(o.ex,o.ey,o.ez);}
 if(p.stance<1&&!rushing){const swing=.05*w.wave(1,.05)*steps;target.z+=swing;target.y+=.3*Math.abs(swing);}
 if(f.quarry)m.brow=f.quarry.y;if(near>0){a.set(-.06,THREE.MathUtils.clamp(m.brow-.11,.85,1.75),.42);target.lerp(a,near);quat.setFromEuler(euler.set(.30,0,Math.PI-.05));hold.slerp(quat,near);pole.lerp(b.set(-1,-.5,.1),near);}
 r.solve();
 // On its way up or down the wrist passes the shoulder in front and on the outside, not through it. It takes time to go round: an arm
 // that falls crosses that height within two frames, and in the rush, where the shoulder comes up to the hand, it has no business there.
 r.at('armR',a);{const aside=name==='rush'||name==='stun'?0:smooth(0,.6,1-((target.y-a.y)/.30)**2)*(1-near);m.past+=THREE.MathUtils.clamp(aside-m.past,-f.dt/.07,f.dt/.07);}const past=name==='stun'?0:m.past;target.x=mix(target.x,Math.min(target.x,a.x-.05),past);target.z=mix(target.z,Math.max(target.z,a.z+.25),past);
 // And a hand that turns over keeps its fingers within the width of the body.
 b.set(0,-.27,0).applyQuaternion(hold).add(target);const spread=Math.hypot(b.x,b.z),out=Math.max(0,spread-.50)/Math.max(spread,.01);target.x-=b.x*out;target.z-=b.z*out;r.reach('armR',target,pole,hold);
 // A corridor is narrow: an elbow that would swing out too far is drawn in towards the chest.
 for(let i=0;i<3;i++){r.at('foreR',a);const over=Math.hypot(a.x,a.z)-.45;if(over<=0)break;pole.normalize().addScaledVector(b.set(-a.x,-.25,-a.z).normalize(),over*4.5);r.reach('armR',target,pole,hold);}
 // The upper arm is a beam: its elbow swings round, it never changes sides from one moment to the next.
 r.at('armR',a);away.copy(target).sub(a).normalize();pole.addScaledVector(away,-pole.dot(away)).normalize();b.copy(m.elbow).addScaledVector(away,-m.elbow.dot(away));
 if(name!=='stun'&&b.lengthSq()>.01){b.normalize();const wide=Math.atan2(a.crossVectors(b,pole).dot(away),b.dot(pole)),most=15*f.dt;if(Math.abs(wide)>most){pole.copy(b).applyAxisAngle(away,Math.sign(wide)*most);r.reach('armR',target,pole,hold);}}
 // Struck, the arm falls as two beams on a hinge: the upper one round the back, the lower one after it in front. The straight way
 // down for the wrist leads through the shoulder, and there an elbow snaps over from one side to the other.
 if(name==='stun'){const q=dropped((t-c.arm[0])/(c.arm[1]-c.arm[0]));if(q<1){r.at('armR',a);r.at('foreR',b).sub(a);r.at('handR',away).sub(a).sub(b);const upper=b.length(),lower=away.length();fall(b,m.struck[0],q,-1);fall(away,m.struck[1],q,1);pole.copy(b);target.copy(a).addScaledVector(b,upper).addScaledVector(away,lower);r.reach('armR',target,pole,hold);}}
 m.elbow.copy(pole);r.at('armR',a);r.at('foreR',b);r.at('handR',away);m.beams[1].copy(away).sub(b).normalize();m.beams[0].copy(b).sub(a).normalize();
 for(const [bone,k] of [['fingersA',1],['fingersB',1.15],['thumb',.6]] as const)r.bone(bone).rotation.set(-p.curl*k*(1-near)-.12*near,0,bone==='thumb'?-.35*p.curl:0);
 legs(f,p,name==='stun'||w.speed<2&&(name==='windup'||w.moving<.2)?own:-1,m.feet);plates(r);
 if(f.arrive>0)arrive(f,p);
 f.ember=.35*p.heat;
}
/** Turns `beam`, given as it comes to rest, back to where it is on its way there from `start`: past the `side` it swings through. */
function fall(beam:THREE.Vector3,start:THREE.Vector3,q:number,side:number){
 const over=1.57*(1-start.dot(beam.normalize()))*q*(1-q);beam.multiplyScalar(q).addScaledVector(start,1-q).z+=side*over;return beam.normalize();
}
/** Feet: on the footsteps, or in the stance it has dropped into. There the floor may slide by under it, as under anything that is
 * pushed: `slide` says how far it has taken up the stance, and -1 that it runs. Then a foot that bears weight stays as it stands,
 * and only finds back to its footsteps in the air. */
function legs(f:Frame,p:Pose,slide:number,steps:readonly Step[]){
 const r=f.rig,w=f.stride,ankle=.09,swift=1-smooth(2,14,w.speed),own=Math.max(0,slide);
 for(const [i,k,s] of [[0,'R',-1],[1,'L',1]] as const){
  const foot=w.feet[i],step=steps[i],o=step.off,q=foot.pitch,/* The rock under the left one reaches farther than the toes. */toe=k==='L'?.20:.15,back=q>0?toe:-.045,right=k==='R';a.set(foot.x,foot.y+ankle*Math.cos(q)+back*Math.sin(q),foot.z+back-back*Math.cos(q)+ankle*Math.sin(q));
  if(!foot.load||slide>=0){stray.set((right?p.rx:p.lx)-a.x,(right?p.ry:p.ly)-a.y,(right?p.rz:p.lz)-a.z,(right?p.rp:p.lp)-q).multiplyScalar(own).sub(o);const far=stray.length(),most=6*f.dt;o.addScaledVector(stray,far>most?most/far:1);}
  target.set(a.x+o.x,a.y+o.y,a.z+o.z);
  // At this speed a foot in the air would be left a whole step behind or be thrown one ahead; it stays under the body instead.
  if(!foot.load){const z=target.z;if(z<-.31){const far=-.31-z;target.z=-.31-.05*(1-Math.exp(-far/.05));target.y+=.22*Math.min(.3,far);}else if(z>.29)target.z=.29+.03*(1-Math.exp((.29-z)/.03));}
  // Neither heel nor toes may stand out beyond the shoulders.
  const wide=Math.hypot(target.x,target.z+.05),most=right?.42:.39;if(wide>most){const k=(most+.03*(1-Math.exp((most-wide)/.03)))/wide;target.x*=k;target.z=(target.z+.05)*k-.05;}
  // A leg this heavy is not flung forward, even when the ground is suddenly fast: what it lags behind it keeps when it lands.
  if(!foot.load&&slide<0){b.copy(target).sub(step.last).setY(0);const far=b.length(),most=9*f.dt;if(far>most){target.x=step.last.x+b.x*most/far;target.z=step.last.z+b.z*most/far;o.x=target.x-a.x;o.z=target.z-a.z;}}
  step.last.copy(target);
  // While it is still arriving the legs hang drawn up; they are the last thing that comes down.
  if(f.arrive>0){const up=smooth(.01,.13,f.arrive);target.y+=.20*up;target.z+=.06*up;}
  // And whatever it is on its way to, toes, heel and rock stay on the floor.
  const pitch=q+o.w;target.y=Math.max(target.y,Math.min(0,foot.y)+ankle*Math.cos(pitch)+(pitch>0?toe:right?-.045:-.10)*Math.sin(pitch));
  const low=mix(.45,1,swift)*smooth(.80,.46,p.hip)*(1-smooth(.2,1,p.rp)*(right?1:0));pole.set(s*mix(.24,.74,low),.05,1);hold.setFromEuler(euler.set(pitch,s*mix(.16,.62,low),0,'YXZ'));r.reach('leg'+k,target,pole,hold);
 }
}
/** The boards of the skirt hang plumb, and lie against the thighs when these come up. */
function plates(r:Rig){
 const lean=r.bone('hips').rotation.x;turn.setFromRotationMatrix(r.frames[r.names.indexOf('hips')]).invert();const way=(['L','R'] as const).map(k=>{r.at('shin'+k,a).sub(r.at('thigh'+k,b)).applyQuaternion(turn).normalize();return {fore:Math.atan2(a.z,Math.max(.05,-a.y)),out:Math.asin(THREE.MathUtils.clamp(a.x*(k==='L'?1:-1),-1,1))};});
 for(const [name] of PLATES){const side=name.endsWith('L')?1:-1,l=way[side>0?0:1],o=r.bone('skirt-'+name).rotation;
  if(name.startsWith('front'))o.set(-Math.max(0,l.fore*.86-.12),0,side*Math.max(0,l.out-.12)*.36,'ZXY');else if(name.startsWith('side'))o.set(-.95*lean-Math.max(0,l.fore-lean-.5)*.35,0,side*Math.max(0,l.out-.10)*.27,'ZXY');else o.set(Math.max(-lean,-l.fore-.16),0,side*Math.max(0,l.out-.3)*.3,'ZXY');}
}
/** It comes together: first only what is white hangs there; then the blocks lock from the neck down; the legs are last. */
function arrive(f:Frame,p:Pose){
 const r=f.rig,left=f.arrive;f.presence=mix(1,.45,smooth(.75,1.5,left));
 const come=(bone:string,n:Vec,at:number)=>{const q=THREE.MathUtils.clamp((at-left)/.20,0,1),d=.20*(1-q*q),o=r.bone(bone);if(left>at)o.scale.setScalar(.0001);o.position.x+=n[0]*d;o.position.y+=n[1]*d;o.position.z+=n[2]*d;};
 for(const [bone,n] of BLOCKS){const at=bone.startsWith('chest')||bone==='faceR'?1.50:bone.startsWith('belly')?1.14:bone.startsWith('pelvis')?1.02:bone.startsWith('stump')?1.26:bone.startsWith('fore')?1.38:0;if(at)come(bone,n,at);}
 for(const [name,x] of PLATES)come('skirt-'+name,[Math.sin(x),-.3,Math.cos(x)],.90);come('armL',[1,.2,0],1.38);
 for(const [k,at,s] of [['L',.52,1],['R',.44,-1]] as const){come('thigh'+k,[s*.5,.2,.5],at);}
 p.heat=0;
}
