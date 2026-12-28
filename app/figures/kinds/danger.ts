import * as THREE from 'three';
import type {Design,Frame} from '../figure.ts';
import type {Rig} from '../rig.ts';
import {gait} from '../gait.ts';
import {hand} from '../hand.ts';
import {handOver,mix,smooth,type Stuff,type Vec} from '../sculpt.ts';
import {HADA,KURO,TSUME} from '../palette.ts';
import {FOOT,PAPER_BACK,paper,stand} from './_danger-stand.ts';
import {COLUMN,HEMS,SASH_ENDS,robe} from './_danger-robe.ts';

const SIDES=[['L',1],['R',-1]] as const,PAPERS=[['paperF',0],['paperL',Math.PI/2],['paperR',-Math.PI/2]] as const,TICK=25*Math.PI/180;
/** The arms are modelled beside the robe, where the light finds them, and are kept inside it until they are wanted. */
const SHOULDER:Vec=[.17,1.72,.02],ELBOW:Vec=[.33,1.50,.02],WRIST:Vec=[.44,1.14,.05];
const SLEEVE:Stuff={...KURO,rough:.86};

/** A stance: hips, roll, spine, roll, chest, roll, neck and last the stand, each as [y, x, z, nod, tip, width]. */
type Spot=[number,number,number,number,number,number];
type Stance=readonly Spot[];
/** Four joints and the stand are written down; the rolls of cloth between them lie half way unless told otherwise. */
function stance(joints:readonly [y:number,x?:number,z?:number,nod?:number,tip?:number][],rolls:readonly (readonly number[]|null)[]=[]):Stance{
 const full=joints.map(j=>[j[0],j[1]??0,j[2]??0,j[3]??0,j[4]??0,1] as Spot),half=(a:Spot,b:Spot)=>a.map((x,i)=>(x+b[i])/2) as Spot,out:Spot[]=[];
 for(let i=0;i<4;i++){out.push(full[i]);if(i<3)out.push((rolls[i] as Spot|undefined)??half(full[i],full[i+1]));}out.push(full[4]);return out;
}
const WALKING=stance([[.45],[1.05],[1.70],[2.02],[FOOT]],[[.76,0,0,0,0,1],[1.375,0,0,0,0,1],[1.87,0,0,0,0,1]]),
 /** Body .12 and neck .14 higher; the hem stays on the floor. */
 RAISED=stance([[.45],[1.10],[1.82],[2.285],[FOOT+.26]],[[.78,0,0,0,0,1],[1.455,0,0,0,0,1],[2.03,0,0,0,0,.95]]),
 /** It bows: the neck that carried the stand looks at you with its hole while the empty tray is held out. */
 OFFERING=stance([[.45,0,-.03],[1.01,0,-.07,.10],[1.57,0,-.06,.30],[1.89,0,.055,1.02],[1.13,0,.355]],[null,null,[1.755,0,-.02,.62,0,1]]),
 LOW=stance([[.35,0,-.05],[.81,0,-.10,.25],[1.18,0,-.03,.55],[1.42,0,.12,1.15],[.72,0,.355]]),
 /** An offering stand on a heap of red cloth. */
 HEAP=stance([[.25,0,0,.05,.08],[.31,.03,.02,-.20,-.20],[.47,-.02,-.01,.18,.16],[.655],[.70]],[[.30,-.02,.01,.08,-.12,1.30],[.365,.01,.01,-.10,.10,1],[.545,.01,-.01,-.08,-.14,1.36]]),
 KNEELING=stance([[.27,0,-.05,-.10,.03],[.70,.03,.05,-.16,-.05],[1.14,.01,-.02,.22,-.10],[1.385,.03,.05,.52,-.40],[1.43,.035,.07,.44,-.43]],[[.44,.02,.02,.10,-.05,1.24],null,null]);

/** What outlasts a single picture: the box turns by ticks, the hem swings like a bell, the groping hand and the bow of giving up come and go smoothly. */
type Habit={turn:number;felt:number;side:number;down:number;x:number;z:number;vx:number;vz:number};
const habits=new WeakMap<Rig,Habit>();
const P=new THREE.Vector3(),Q=new THREE.Quaternion(),PP=new THREE.Vector3(),PQ=new THREE.Quaternion(),E=new THREE.Euler(),V=new THREE.Vector3(),W=new THREE.Vector3(),H=new THREE.Quaternion(),H2=new THREE.Quaternion(),pole=new THREE.Vector3();
const clamp=(x:number,a=0,b=1)=>x<a?a:x>b?b:x;
/** Places a bone by where it shall be in the figure instead of relative to its parent. */
function put(r:Rig,name:string,p:THREE.Vector3,q:THREE.Quaternion,parent:THREE.Vector3|null,turned:THREE.Quaternion){const b=r.bone(name);b.position.copy(p);if(parent){H2.copy(turned).invert();b.position.sub(parent).applyQuaternion(H2);b.quaternion.copy(H2).multiply(q);}else b.quaternion.copy(q);}
const now=WALKING.map(j=>[...j] as Spot);
function towards(to:Stance,share:(i:number)=>number){now.forEach((j,i)=>{const t=share(i);for(let k=0;k<6;k++)j[k]=mix(j[k],to[i][k],t);});}
/** Seconds since it began to wake, read back from `sleep`. */
const awake=(sleep:number)=>1.5*(.5-Math.sin(Math.asin(clamp(2*sleep-1,-1,1))/3));
function habit(f:Frame){
 const w=f.stride;let h=habits.get(f.rig);const calm=f.read==='search'||f.read==='patrol'&&f.search>.5;
 // Looking round it goes by ticks of 25°, searching by ticks of 30° left, middle, right, one for every second footfall.
 const step=calm?[0,1,0,-1][Math.floor(f.since*w.walk.cadence(4.1))%4]*Math.PI/6*f.idle:0,aim=f.read==='look'?TICK*Math.round(f.lead/TICK):f.lead+step;
 if(!h||f.dt===0){habits.set(f.rig,h={turn:aim,felt:0,side:1,down:0,x:0,z:0,vx:0,vz:0});return h;}
 const most=(calm||f.read==='look'?4.2:9)*f.dt;h.turn+=clamp(aim-h.turn,-most,most);
 const gropes=f.felt&&(f.read==='suspect'||f.read==='startle')&&!!f.quarry;if(gropes&&h.felt<.02)h.side=f.quarry!.x>=0?1:-1;
 h.felt+=clamp((gropes?1:0)-h.felt,-f.dt/.4,f.dt/.3);h.down+=clamp((f.read==='giveup'?1:0)-h.down,-f.dt/.6,f.dt/.5);
 // The hem trails behind the way it goes, overshoots once when it stops and hangs still a quarter of a second later.
 const drag=.30*(w.speed/8.9)**1.4,tx=-w.aside*drag,tz=-w.ahead*drag,n=Math.max(1,Math.ceil(f.dt*240)),dt=f.dt/n;
 for(let i=0;i<n;i++){h.vx+=(210*(tx-h.x)-20*h.vx)*dt;h.vz+=(210*(tz-h.z)-20*h.vz)*dt;h.x+=h.vx*dt;h.z+=h.vz*dt;}
 return h;
}
/** 三方: an offering stand where the head should be, dead level, open to three sides, and empty. */
export const danger:Design={
 walk:gait(.99,.142,.40,.03),
 build(s){
  robe(s);s.bone('stand','chest',[0,FOOT,0]);stand(s);PAPERS.forEach(([name,yaw],i)=>paper(s,name,yaw,i*3+1));
  for(const [k,d] of SIDES){
   const m=([x,y,z]:Vec):Vec=>[x*d,y,z];s.bone('arm'+k,'chest',m(SHOULDER));s.bone('fore'+k,'arm'+k,m(ELBOW));s.bone('hand'+k,'fore'+k,m(WRIST));
   s.limb([m([.115,1.765,.02]),m(SHOULDER),m([.255,1.612,.02]),m(ELBOW),m([.378,1.345,.033]),m([.428,1.178,.047])],[.040,.050,.045,.042,.037,.034],{around:12,steps:13,ends:[true,false],stuff:SLEEVE,occlusion:.5,bind:handOver(['arm'+k,'fore'+k],[.487],.06,'v')});
   // The cuff is turned in; the wrist comes out of the dark.
   s.loft([{at:m([.424,1.190,.046]),rx:.034},{at:m([.4315,1.166,.048]),rx:.037},{at:m([.4325,1.162,.048]),rx:.0345},{at:m([.429,1.175,.047]),rx:.027}],{around:12,steps:4,ends:[false,true],stuff:SLEEVE,occlusion:.4,bind:'fore'+k});
   s.limb([m([.422,1.20,.045]),m(WRIST)],[.022,.0215],{around:9,steps:2,flat:1.15,stuff:HADA,occlusion:.4,bind:handOver(['fore'+k,'hand'+k],[1.152],.014)});
   hand(s,{parent:'hand'+k,at:m(WRIST),side:d,size:1.02,reach:1.18,stuff:HADA,nail:TSUME,curl:.35});
  }
 },
 joints(r){
  for(const [k,d] of SIDES)r.limb('arm'+k,'arm'+k,'fore'+k,'hand'+k,[d,.45,0]);
  for(const [name,tip] of SASH_ENDS)r.spring([name],tip,{stiff:8,keep:.88,gravity:8,limit:.8,floor:.02});
 },
 pose(f){
  const {rig:r,stride:w}=f,h=habit(f),t=awake(f.sleep),asleep=(from:number,to:number)=>f.sleep<=0?0:1-smooth(from,to,t),
   // Struck, everything has fallen within .18 s; getting up again takes more than half a second.
   struck=f.read==='stunned'?smooth(0,.18,-Math.log(Math.max(1e-9,1-f.stun))/26):smooth(0,1,f.stun),
   rise=smooth(.08,1,f.open),low=f.quarry?smooth(1.45,1.15,f.quarry.y):0,near=f.near*(1-struck);
  towards(WALKING,()=>1);towards(RAISED,()=>rise);
  const lean=.105*smooth(.15,.8,w.run)*(1-near);now.forEach((j,i)=>{j[2]+=j[0]*Math.sin(lean);if(i<7)j[3]+=lean;});
  if(near>0){towards(OFFERING,()=>near);if(low>0)towards(LOW,()=>near*low);}
  for(const j of now)j[0]-=.04*h.down*Math.min(1,j[0]/2);
  // It wakes from the stand downwards: the stand goes up level and pulls the cloth after it.
  towards(HEAP,i=>asleep(.5-.055*i,1.42-.045*i));towards(KNEELING,()=>struck);
  let up:THREE.Vector3|null=null;const parents:Record<string,[THREE.Vector3,THREE.Quaternion]>={};
  COLUMN.forEach(([name,parent],i)=>{const [y,x,z,nod,tip,wide]=now[i],b=r.bone(name);P.set(x,y,z);Q.setFromEuler(E.set(nod,0,tip,'XYZ'));const from=parent?parents[parent]:null;put(r,name,P,Q,from?.[0]??null,from?.[1]??PQ);parents[name]=[P.clone(),Q.clone()];if(name==='roll1'||name==='roll3'||name==='neck')b.scale.set(wide,name==='roll1'?mix(1,.5,clamp((wide-1)/.62)):1,wide);});
  // The stand answers to nobody but the level of the world.
  const [y,x,z,nod,tip]=now[7];P.set(x,y,z);Q.setFromEuler(E.set(nod,h.turn*(1-struck),tip,'XZY'));up=parents.chest[0];put(r,'stand',P,Q,up,parents.chest[1]);
  const thin=1-.20*rise*(1-struck);r.bone('neck').scale.set(thin,1,thin);
  // The papers are the last to come up and the first to go; lying down they show the soot of their backs.
  const gone=Math.max(smooth(.05,.30,f.sleep),struck,smooth(.02,.3,f.stun),h.down),forward=smooth(0,.4,f.open);
  for(const [name,yaw] of PAPERS){const b=r.bone(name),out=(yaw?-.05:.07)*forward*(1-gone);b.position.x+=Math.sin(yaw)*(out-PAPER_BACK*.4*gone);b.position.z+=Math.cos(yaw)*(out-PAPER_BACK*.4*gone);b.position.y-=.112*gone;const bow=mix(.5*(1-forward),Math.PI/2,gone);b.rotation.set(yaw?0:bow,0,-Math.sign(yaw)*bow);}
  skirts(f,h,Math.max(asleep(.5,1.4),struck),1-struck);arms(f,rise,near,struck,h);
 },
};
/** The hem: it trails, every hidden footfall sends one low swell up it, and when the hips come down it lies out on the floor. */
function skirts(f:Frame,h:Habit,spread:number,alive:number){
 const {rig:r,stride:w}=f,pace=w.walk.cadence(w.speed),swells=.021*f.idle*w.moving*(1-.5*w.run)*alive,flutter=.10*f.idle*smooth(.3,1,w.run)*alive,x=h.x*alive,z=h.z*alive;
 HEMS.forEach((a,i)=>{
  const sin=Math.sin(a),cos=Math.cos(a),root=r.bone('hem'+i),knee=r.bone('hem'+i+'b'),
   swell=(late:number)=>{let sum=0;for(const home of w.homes){const since=((w.phase+home.phase)%1)/pace-late;if(since>0&&since<.30)sum+=(.65+.35*Math.sign(home.x)*sin)*Math.sin(Math.PI*since/.30)**2;}return sum*swells;},
   above=swell(.13),below=swell(0)-above,wave=flutter*Math.sin((w.phase*2-.16*Math.abs(Math.sin(a/2))+i*.37)*Math.PI*2),lie=spread*(.44+.13*Math.sin(i*2.6+1)),flat=spread*(1.42-.44-.13*Math.sin(i*2.6+1));
  root.position.x+=sin*above;root.position.z+=cos*above;knee.position.x+=sin*below;knee.position.z+=cos*below;
  // Cloth that is pressed against what walks inside gives way less than cloth that blows free.
  const free=.62+.38*Math.max(0,sin*Math.sign(x||1)*Math.min(1,Math.abs(x)*9)+cos*Math.sign(z||1)*Math.min(1,Math.abs(z)*9));
  tilt(root,x*.75*free+sin*lie,z*.75*free+cos*lie);tilt(knee,x*.9*free+(sin*flat+Math.sign(x)*Math.abs(x)*wave*3),z*.9*free+cos*flat+Math.sign(z)*Math.abs(z)*wave*3);});
 const sole=r.bone('sole').position;sole.x+=x*.15;sole.z+=z*.15;sole.y=Math.max(sole.y,.035-now[0][0]);
}
/** Swings a hanging bone towards a direction on the floor, by as many radians as that direction is long. */
function tilt(b:THREE.Bone,x:number,z:number){const by=Math.hypot(x,z);if(by>1e-6)b.quaternion.setFromAxisAngle(V.set(-z/by,0,x/by),by);}
function arms(f:Frame,rise:number,near:number,struck:number,h:Habit){
 const r=f.rig,standAt=P.clone(),standTurn=Q.clone();
 for(const [k,d] of SIDES){const out=Math.max(smooth(0,.45,rise),h.side===d?smooth(0,.5,h.felt):0,struck);r.bone('arm'+k).position.x=mix(.070,SHOULDER[0],out)*d;}
 r.solve();
 for(const [k,d] of SIDES){
  const gropes=h.side===d?smooth(0,1,h.felt):0,sleep=f.sleep>0?1-smooth(.3,1.3,awake(f.sleep)):0,q=rise;
  // Folded away: hanging straight down inside the cloth, or laid together in the heap.
  r.at('chest',V,[d*.075,1.085,.0]);V.lerp(W.set(d*.11,.24,.10),sleep);H.identity();
  // On its way to the box a hand comes out of the side fold low, swings wide and closes from below.
  const grip=W.set(d*.222,-.045,.098).applyQuaternion(standTurn).add(standAt),b0=(1-q)**2,b1=2*q*(1-q);V.set(b0*V.x+b1*d*.52+q*q*grip.x,b0*V.y+b1*1.52+q*q*grip.y,b0*V.z+b1*.20+q*q*grip.z);
  H.slerp(H2.setFromEuler(E.set(0,h.turn+d*.28,-d*(Math.PI/2-.10),'YXZ')),smooth(.15,.9,q));
  if(gropes>0){V.lerp(W.set(d*.30,1.15,.38),gropes);H.slerp(H2.setFromEuler(E.set(-1.35,d*.15,-d*.35,'YXZ')),gropes);}
  if(struck>0){V.lerp(W.set(d*.31,.58,.06),struck);H.slerp(H2.setFromEuler(E.set(-.10,d*.3,-d*.06,'YXZ')),struck);}
  pole.set(d*q,-.15*q,-(1-q)).lerp(W.set(d*.6,-.2,-.6),Math.max(near*.6,struck,gropes*.7));r.reach('arm'+k,V,pole,H);
  const hold=q*(1-gropes)*(1-struck),finger=(part:string)=>r.bone('hand'+k+'-'+part).rotation;
  finger('fingers').z=d*(.10+.12*hold+.25*struck-.05*gropes);finger('tips').z=d*(.15+.25*hold+.45*struck-.05*gropes);finger('thumb').set(-.25*hold+.3*gropes,0,-d*.15*hold);
 }
}
